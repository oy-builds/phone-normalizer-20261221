[![make.fun · u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/oy-builds/phone-normalizer-20261221/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/oy-builds/phone-normalizer-20261221/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

# Fastest Phone Normalizer

A Node 22 program that normalizes messy international phone numbers to
E.164 form, or writes `INVALID`, following the bounty's seven steps and its
table of 46 calling codes exactly.

`main.ts` is a one-line entry point importing `run.mjs`, so Node's type
stripping at startup stays trivial. `run.mjs` makes a single pass over the
input bytes with no per-line strings: it scans each line once, collecting
digits into a reused typed array, validates any extension tail in place,
resolves the international prefix, calling code (a switch over the table,
grouped by trunk prefix and allowed national lengths), trunk zero and
national length, and writes answers into one preallocated output buffer.

It reads the only file in `/input` and writes `/output/<id>.out`, one answer
line per input line, deterministically.
