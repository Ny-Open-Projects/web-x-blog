#!/bin/sh
# Simulate what a properly configured JAVA_HOME + PATH gives you
echo "JAVA_HOME=$JAVA_HOME"
echo "java command resolved to: $(which java)"
java -version 2>&1
echo "--- bin directory contents (first 8 entries) ---"
ls "$JAVA_HOME/bin" | head -8
