// Finds lettering, reads it and says it in spoken Arabic, on all of the device's cores.
// Plain C on the outside, so that Swift can call it and the same file can be tested on any computer.
#pragma once
#include <stddef.h>
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif

/// Loads one model. `parts` are the files it is cut into, in order; they are unpacked when they are gzipped.
/// `name` is find, read, encoder or decoder. Gives 0, or -1 with a reason in yalla_problem().
int yalla_open(const char *name, const char *const *parts, int count, size_t size);
/// Forgets every model, when the phone needs the room.
void yalla_close(void);

/// Each of these takes a request and gives an answer to be handed back to yalla_free(). NULL means it failed.
/// find: u32 width, u32 height, RGBA pixels  ->  one float per pixel, how likely it is lettering.
uint8_t *yalla_find(const uint8_t *data, size_t size, size_t *out);
/// read: u32 strips, then for each: u32 width, RGBA pixels 48 tall  ->  for each: u32 steps, u32 letters, floats.
uint8_t *yalla_read(const uint8_t *data, size_t size, size_t *out);
/// say: u32 lines, then for each: u32 length, i32 pieces  ->  for each: u32 wordings, then f32 score, u32 length, i32 pieces.
uint8_t *yalla_say(const uint8_t *data, size_t size, size_t *out);
void yalla_free(uint8_t *data);
const char *yalla_problem(void);

#ifdef __cplusplus
}
#endif
