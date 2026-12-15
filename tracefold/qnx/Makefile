# Run after sourcing qnxsdp-env.sh on the development host.
QCC ?= qcc
VARIANT ?= gcc_ntox86_64
CFLAGS ?= -std=c11 -D_QNX_SOURCE -Wall -Wextra -O2
.PHONY: all
all: reply_lab
reply_lab: reply_lab.c Makefile
	$(QCC) -V$(VARIANT) $(CFLAGS) -o $@ $<
