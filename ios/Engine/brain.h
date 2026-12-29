// The language model that translates whole pages. It runs on the phone itself and never uses the network.
// Plain C on the outside, for Swift and for the checks on other computers.
#pragma once
#include <stddef.h>
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif

/// Loads the model file. `room` is how many tokens a page may take, question and answer together. 0, or -1 with yalla_brain_problem().
int yalla_brain_open(const char *path, int room);
/// Forgets the model. Waits for an answer that is being written to stop first.
void yalla_brain_close(void);
int yalla_brain_ready(void);

/// Gets a piece of the answer as it is written. Giving 0 stops it.
typedef int (*yalla_brain_word)(void *who, const char *piece, size_t size);
/// Answers `question`, which holds the model's own marks for turns. `shape` is a GBNF grammar the answer must follow, or "".
/// What a question has in common with the one before it is not read again. Gives the number of tokens written, or -1.
int yalla_brain_ask(const char *question, const char *shape, int most, yalla_brain_word word, void *who);
/// Ends the answer that is being written.
void yalla_brain_hush(void);
/// Ends that, and the loading of a model too. Nothing starts again until yalla_brain_close().
void yalla_brain_stop(void);
const char *yalla_brain_problem(void);
/// Milliseconds spent reading and writing in the last answer, and how many tokens were read: { read, write, tokens }.
void yalla_brain_took(double out[3]);

#ifdef __cplusplus
}
#endif
