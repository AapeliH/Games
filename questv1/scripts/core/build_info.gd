## Single source of truth for the running build's version stamp.
## Bumped on every meaningful build so a player (or screenshot) can prove
## which code is actually running. Format: milestone-git-shortsha.
class_name BuildInfo
extends RefCounted

const VERSION := "M5-hudfix3"