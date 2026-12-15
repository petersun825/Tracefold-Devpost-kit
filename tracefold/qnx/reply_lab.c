// QNX SDP 8.0. A simulated fan controller and a slow data service.
// This lab exchanges messages within one process. It never drives an actuator.
#include <sys/neutrino.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <errno.h>
#include <time.h>
#include <unistd.h>

enum { SAMPLES = 400 };
struct request {
    uint32_t sequence;
    int32_t pressure_pa;
};
struct config {
    int channel;
    int delayed;
};

static void fail(const char *operation) {
    perror(operation);
    exit(EXIT_FAILURE);
}

static void sleep_ms(long ms) {
    struct timespec delay = {0, ms * 1000000L};
    while (nanosleep(&delay, &delay) < 0) {
        if (errno != EINTR) fail("nanosleep");
    }
}

static void *service(void *opaque) {
    const struct config *cfg = opaque;
    union {
        struct _pulse pulse;
        struct request req;
    } msg;
    unsigned count = 0;
    while (count < SAMPLES) {
        rcvid_t id = MsgReceive(cfg->channel, &msg, sizeof msg, NULL);
        if (id < 0) fail("MsgReceive");
        if (id == 0) continue;
        // Stand in for a blocking historian write before the reply.
        if (cfg->delayed && msg.req.sequence % 4 == 0) sleep_ms(8);
        int32_t correction = 300 - msg.req.pressure_pa;
        if (MsgReply(id, 0, &correction, sizeof correction) < 0) fail("MsgReply");
        ++count;
    }
    return NULL;
}

int main(int argc, char **argv) {
    if (argc > 2 || (argc == 2 && strcmp(argv[1], "fast") && strcmp(argv[1], "slow"))) {
        fprintf(stderr, "usage: %s [slow|fast]\n", argv[0]);
        return EXIT_FAILURE;
    }
    struct config cfg = {ChannelCreate(_NTO_CHF_PRIVATE), argc == 1 || !strcmp(argv[1], "slow")};
    if (cfg.channel < 0) fail("ChannelCreate");
    int coid = ConnectAttach(0, 0, cfg.channel, _NTO_SIDE_CHANNEL, 0);
    if (coid < 0) fail("ConnectAttach");
    pthread_t worker;
    int error = pthread_create(&worker, NULL, service, &cfg);
    if (error) { errno = error; fail("pthread_create"); }
    printf("Fan client PID %ld, TID 1, mode %s\n", (long)getpid(), cfg.delayed ? "slow" : "fast");
    fflush(stdout);
    for (uint32_t i = 1; i <= SAMPLES; ++i) {
        // One sleep per iteration makes a wake-to-next-sleep analysis possible.
        sleep_ms(10);
        struct request req = {i, 285 + (int32_t)(i % 30)};
        int32_t reply = 0;
        if (MsgSend(coid, &req, sizeof req, &reply, sizeof reply) < 0) fail("MsgSend");
        if (reply != 300 - req.pressure_pa) {
            fprintf(stderr, "unexpected reply\n");
            return EXIT_FAILURE;
        }
    }
    error = pthread_join(worker, NULL);
    if (error) { errno = error; fail("pthread_join"); }
    if (ConnectDetach(coid) < 0) fail("ConnectDetach");
    if (ChannelDestroy(cfg.channel) < 0) fail("ChannelDestroy");
    puts("400 pressure replies validated");
    return EXIT_SUCCESS;
}
