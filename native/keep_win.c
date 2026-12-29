// Windows: no session keeper yet. Only the look for a newer release.
#include <windows.h>
#include <stdio.h>
#include "keep.h"

uint32_t ft_keep_start(const uint8_t *dir) { (void)dir; return 0; }
void ft_keep_give(uint64_t id, int32_t fd, int32_t shell) { (void)id; (void)fd; (void)shell; }
void ft_keep_drop(uint64_t id) { (void)id; }
void ft_keep_note(uint64_t id, const uint8_t *data, uint64_t len) { (void)id; (void)data; (void)len; }
int32_t ft_keep_pid(uint64_t id) { (void)id; return 0; }
uint64_t ft_keep_command(const uint8_t *dir, uint64_t id, uint8_t *out, uint64_t cap) { (void)dir; (void)id; (void)out; (void)cap; return 0; }
void ft_leave(void) {}
int32_t ft_keeper_run(const uint8_t *dir) { (void)dir; return 1; }
int32_t ft_attach_run(const uint8_t *dir, uint64_t id) { (void)dir; (void)id; return 1; }

void ft_fetch(const uint8_t *url, const uint8_t *file) {
    char line[2048];
    snprintf(line, sizeof line, "curl.exe -fsS --max-time 20 -A fruit-terminal -o \"%s\" \"%s\"", (const char *)file, (const char *)url);
    STARTUPINFOA si = { .cb = sizeof si };
    PROCESS_INFORMATION pi;
    if (CreateProcessA(NULL, line, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, NULL, &si, &pi)) {
        CloseHandle(pi.hThread);
        CloseHandle(pi.hProcess);
    }
}
