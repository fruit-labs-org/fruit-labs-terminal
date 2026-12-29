#include <windows.h>
#include <shellapi.h>
#include "drop.h"

void *blood_win_hwnd_for_host(uint64_t host);

#define FT_OLD L"FruitTerminalProc"
#define FT_HOST L"FruitTerminalHost"

static void ft_take_files(HWND window, HDROP drop) {
    UINT count = DragQueryFileW(drop, 0xFFFFFFFFu, NULL, 0);
    uint64_t size = 1;
    for (UINT i = 0; i < count; i++) size += (uint64_t)DragQueryFileW(drop, i, NULL, 0) * 3 + 1;
    uint8_t *out = malloc(size);
    uint64_t len = 1;
    if (out) out[0] = 'f';
    for (UINT i = 0; out && i < count; i++) {
        UINT chars = DragQueryFileW(drop, i, NULL, 0) + 1;
        wchar_t *path = malloc(chars * sizeof *path);
        if (path && DragQueryFileW(drop, i, path, chars)) {
            int wrote = WideCharToMultiByte(CP_UTF8, 0, path, -1, (char *)out + len, (int)(size - len), NULL, NULL);
            if (wrote > 1) len += (uint64_t)wrote;
        }
        free(path);
    }
    POINT p = { 0, 0 };
    (void)DragQueryPoint(drop, &p);
    UINT dpi = GetDpiForWindow(window);
    float scale = dpi ? (float)dpi / 96.0f : 1.0f;
    uint64_t host = (uint64_t)(uintptr_t)GetPropW(window, FT_HOST);
    if (out && len > 1) ft_drop_add(host, (float)p.x / scale, (float)p.y / scale, out, len);
    free(out);
    DragFinish(drop);
    (void)SetForegroundWindow(window);
}

static LRESULT CALLBACK ft_proc(HWND window, UINT message, WPARAM w, LPARAM l) {
    WNDPROC old = (WNDPROC)GetPropW(window, FT_OLD);
    if (message == WM_DROPFILES) {
        ft_take_files(window, (HDROP)w);
        return 0;
    }
    if (message == WM_NCDESTROY) {
        (void)SetWindowLongPtrW(window, GWLP_WNDPROC, (LONG_PTR)old);
        (void)RemovePropW(window, FT_OLD);
        (void)RemovePropW(window, FT_HOST);
    }
    return old ? CallWindowProcW(old, window, message, w, l) : DefWindowProcW(window, message, w, l);
}

// Lets this window take files. 0 while it has no native window.
uint32_t ft_drop_enable(uint64_t host) {
    HWND window = blood_win_hwnd_for_host(host);
    if (!window) return 0;
    if (GetPropW(window, FT_OLD)) return 1;
    LONG_PTR old = GetWindowLongPtrW(window, GWLP_WNDPROC);
    if (!old || !SetPropW(window, FT_HOST, (HANDLE)(uintptr_t)host) || !SetPropW(window, FT_OLD, (HANDLE)old)) return 0;
    (void)SetWindowLongPtrW(window, GWLP_WNDPROC, (LONG_PTR)ft_proc);
    DragAcceptFiles(window, TRUE);
    return 1;
}
