// Files, pictures and text dropped on a window. The UI library has no event for them, so the app adds one.
// A drop waits in a list until the main loop takes it. Everything runs on the main thread.
#pragma once
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

uint64_t blood_ui_post_event(uint64_t host, uint64_t kind, uint64_t mods, int64_t a, int64_t b);

// Same number as `dm_EV_PTY_WAKE`: only wakes the main loop.
#define FT_WAKE 0x4002u

typedef struct FtDrop {
    struct FtDrop *next;
    uint64_t host, len;
    float x, y;
    uint8_t data[];
} FtDrop;

static FtDrop *ft_drops;

static FtDrop **ft_drop_find(uint64_t host) {
    FtDrop **at = &ft_drops;
    while (*at && (*at)->host != host) at = &(*at)->next;
    return at;
}

// `data` is 'f' and paths that each end in NUL, or 't' and text.
static void ft_drop_add(uint64_t host, float x, float y, const void *data, uint64_t len) {
    FtDrop *d = malloc(sizeof *d + len);
    if (!d) return;
    *d = (FtDrop){ .host = host, .len = len, .x = x, .y = y };
    memcpy(d->data, data, len);
    FtDrop **at = &ft_drops;
    while (*at) at = &(*at)->next;
    *at = d;
    (void)blood_ui_post_event(host, FT_WAKE, 0, 0, 0);
}

// Size of the first drop waiting for this window, or 0.
uint64_t ft_drop_size(uint64_t host) {
    FtDrop *d = *ft_drop_find(host);
    return d ? d->len : 0;
}

// Moves the first drop into `out` and says where it fell, in points from the top left.
uint64_t ft_drop_take(uint64_t host, float *x, float *y, uint8_t *out, uint64_t cap) {
    FtDrop **at = ft_drop_find(host), *d = *at;
    if (!d || cap < d->len) return 0;
    uint64_t len = d->len;
    *x = d->x; *y = d->y;
    memcpy(out, d->data, len);
    *at = d->next;
    free(d);
    return len;
}
