// Sessions that outlive the app, and the look for a newer release.
// A small "keeper" process holds a copy of every terminal. It does nothing while the app runs. When the
// app goes away it reads what the programs print, and hands each terminal back to the next app.
#pragma once
#include <stdint.h>

// Connects to the keeper for this settings folder, starting it first if needed.
uint32_t ft_keep_start(const uint8_t *dir);
// Gives the keeper a copy of a new terminal.
void ft_keep_give(uint64_t id, int32_t fd, int32_t shell);
// The session was closed on purpose, so the keeper lets go.
void ft_keep_drop(uint64_t id);
// What was on the screen, shown again when the session comes back.
void ft_keep_note(uint64_t id, const uint8_t *data, uint64_t len);
// The shell of a held session, or 0.
int32_t ft_keep_pid(uint64_t id);
// The command that shows a held session in a new terminal. Returns its length.
uint64_t ft_keep_command(const uint8_t *dir, uint64_t id, uint8_t *out, uint64_t cap);
// Leaves at once, so that no terminal is hung up on the way out.
void ft_leave(void);
// The two helper programs, both run from the app's own binary.
int32_t ft_keeper_run(const uint8_t *dir);
int32_t ft_attach_run(const uint8_t *dir, uint64_t id);
// Asks GitHub for the latest release in the background, into `file`.
void ft_fetch(const uint8_t *url, const uint8_t *file);
