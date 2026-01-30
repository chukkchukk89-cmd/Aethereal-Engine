#!/bin/bash
# god_debug.sh: A wrapper for autonomous agents to profile execution
COMMAND=$1
STRACE_LOG="debug_trace.log"

# Trace system calls, file access, and network activity
strace -e trace=openat,read,write,connect -o $STRACE_LOG $COMMAND

# AI Analysis: Feed the tail of this log back to the agent
echo "--- EXECUTION TRACE SUMMARY ---"
tail -n 50 $STRACE_LOG | grep -E "ENOENT|EACCES|error"
