@echo off
git --git-dir="%~dp0.history" --work-tree="%~dp0." %*
