## Why

A birthplace could be matched to a Thai province only, so people born in different districts shared one pin, and text such as "เชียงของ, เชียงราย" got no pin at all.

## What Changes

- The birthplace is chosen in dropdowns: province, then its districts, then the district's subdistricts. Any step can be the last, and anywhere else can still be typed.
- The finest chosen part is pinned on the map.
- Places already saved as "subdistrict, district, province" open in the dropdowns.
- Claude and other connected apps pin the same way when they add or edit someone.

## Impact

- 7,436 subdistricts ship as one file per province, loaded when that province is chosen and left out of the offline cache.
- No database change: the birthplace stays one encrypted text.
