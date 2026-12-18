"""Input hardening for ffmpeg/ffprobe on uploaded media.

Ported from upstream LearnHouse 447c74dbd. Without a protocol whitelist a
crafted upload (an HLS playlist, a concat list, a file with an embedded
reference) can make ffmpeg open local files or fetch remote URLs. Uploaded
media only ever needs local file reads, so everything else is refused.

Place ``*SAFE_INPUT_ARGS`` immediately before every ``-i <path>`` and before
the input path of every ffprobe call.
"""

SAFE_INPUT_ARGS: tuple[str, ...] = ("-protocol_whitelist", "file,pipe")
