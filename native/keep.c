#define _GNU_SOURCE
#define _DARWIN_C_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <signal.h>
#include <spawn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <sys/wait.h>
#include <termios.h>
#include <unistd.h>
#ifdef __APPLE__
#include <mach-o/dyld.h>
#endif
#include "keep.h"

extern char **environ;

enum { GIVE = 1, DROP, NOTE, LIST_PID, TAKE };
enum { RING = 1 << 20, MAX_HELD = 256, MAX_CLIENTS = 32 };

typedef struct { uint32_t op; int32_t pid; uint64_t id, len; } Msg;

static void self_path(char *out, size_t cap) {
#ifdef __APPLE__
    uint32_t size = (uint32_t)cap;
    if (_NSGetExecutablePath(out, &size) != 0) out[0] = 0;
#else
    ssize_t n = readlink("/proc/self/exe", out, cap - 1);
    out[n > 0 ? n : 0] = 0;
#endif
}

// A socket name has about 100 bytes, so a long settings folder gets a short stand-in in /tmp.
static void socket_name(const char *dir, struct sockaddr_un *a) {
    memset(a, 0, sizeof *a);
    a->sun_family = AF_UNIX;
    if (snprintf(a->sun_path, sizeof a->sun_path, "%s/keeper.sock", dir) < (int)sizeof a->sun_path) return;
    uint64_t h = 1469598103934665603u;
    for (const char *p = dir; *p; p++) h = (h ^ (uint8_t)*p) * 1099511628211u;
    snprintf(a->sun_path, sizeof a->sun_path, "/tmp/fruit-keeper-%u-%llx.sock", (unsigned)getuid(), (unsigned long long)h);
}

static void cloexec(int fd) { fcntl(fd, F_SETFD, FD_CLOEXEC); }

static int dial(const char *dir) {
    struct sockaddr_un a;
    socket_name(dir, &a);
    int s = socket(AF_UNIX, SOCK_STREAM, 0);
    if (s < 0) return -1;
    cloexec(s);
    if (connect(s, (struct sockaddr *)&a, sizeof a) == 0) return s;
    close(s);
    return -1;
}

static int write_all(int fd, const void *data, size_t len) {
    const uint8_t *p = data;
    while (len) {
        ssize_t n = write(fd, p, len);
        if (n > 0) { p += n; len -= (size_t)n; continue; }
        if (n < 0 && errno == EINTR) continue;
        if (n < 0 && errno == EAGAIN) { struct pollfd w = { fd, POLLOUT, 0 }; if (poll(&w, 1, 5000) > 0) continue; }
        return 0;
    }
    return 1;
}

static int read_all(int fd, void *data, size_t len) {
    uint8_t *p = data;
    while (len) {
        ssize_t n = read(fd, p, len);
        if (n > 0) { p += n; len -= (size_t)n; continue; }
        if (n < 0 && errno == EINTR) continue;
        return 0;
    }
    return 1;
}

// A message, with a terminal riding along when `fd` is not -1.
static int send_msg(int s, Msg m, int fd) {
    struct iovec iov = { &m, sizeof m };
    union { struct cmsghdr h; char b[CMSG_SPACE(sizeof(int))]; } c = {0};
    struct msghdr h = { .msg_iov = &iov, .msg_iovlen = 1 };
    if (fd >= 0) {
        h.msg_control = c.b;
        h.msg_controllen = sizeof c.b;
        struct cmsghdr *cm = CMSG_FIRSTHDR(&h);
        cm->cmsg_level = SOL_SOCKET;
        cm->cmsg_type = SCM_RIGHTS;
        cm->cmsg_len = CMSG_LEN(sizeof(int));
        memcpy(CMSG_DATA(cm), &fd, sizeof fd);
    }
    ssize_t n;
    do n = sendmsg(s, &h, 0); while (n < 0 && errno == EINTR);
    return n == (ssize_t)sizeof m;
}

static int recv_msg(int s, Msg *m, int *fd) {
    struct iovec iov = { m, sizeof *m };
    union { struct cmsghdr h; char b[CMSG_SPACE(sizeof(int))]; } c;
    struct msghdr h = { .msg_iov = &iov, .msg_iovlen = 1, .msg_control = c.b, .msg_controllen = sizeof c.b };
    ssize_t n;
    do n = recvmsg(s, &h, 0); while (n < 0 && errno == EINTR);
    *fd = -1;
    if (n <= 0) return 0;
    for (struct cmsghdr *cm = CMSG_FIRSTHDR(&h); cm; cm = CMSG_NXTHDR(&h, cm))
        if (cm->cmsg_level == SOL_SOCKET && cm->cmsg_type == SCM_RIGHTS) { memcpy(fd, CMSG_DATA(cm), sizeof *fd); cloexec(*fd); }
    return (size_t)n == sizeof *m || read_all(s, (uint8_t *)m + n, sizeof *m - (size_t)n);
}

// ---- the keeper ----

typedef struct { uint64_t id, len; int fd, pid, owner; uint8_t *text; } Held;
static Held held[MAX_HELD];

static void keep_text(Held *h, const uint8_t *data, size_t len) {
    if (!h->text && !(h->text = malloc(RING))) return;
    if (len >= RING) { data += len - RING; len = RING; h->len = 0; }
    if (h->len + len > RING) {
        size_t cut = h->len + len - RING;
        // Start again at a line, never in the middle of a colour code.
        const uint8_t *nl = memchr(h->text + cut, '\n', h->len - cut);
        cut = nl ? (size_t)(nl - h->text) + 1 : h->len;
        memmove(h->text, h->text + cut, h->len - cut);
        h->len -= cut;
    }
    memcpy(h->text + h->len, data, len);
    h->len += len;
}

static void let_go(Held *h) {
    if (!h->id) return;
    close(h->fd);
    free(h->text);
    *h = (Held){0};
}

static Held *find(uint64_t id) {
    for (int i = 0; i < MAX_HELD; i++) if (held[i].id == id) return &held[i];
    return NULL;
}

// 0 when this client is finished.
static int serve(int c) {
    Msg m;
    int fd;
    if (!recv_msg(c, &m, &fd)) return 0;
    Held *h = m.id ? find(m.id) : NULL;
    if (m.op == GIVE && fd >= 0) {
        if (h) let_go(h);
        if ((h = find(0))) *h = (Held){ .id = m.id, .fd = fd, .pid = m.pid, .owner = c };
        else close(fd);
        return 1;
    }
    if (fd >= 0) close(fd);
    if (m.op == DROP && h) let_go(h);
    if (m.op == NOTE) {
        uint8_t *data = m.len <= RING ? malloc(m.len ? m.len : 1) : NULL;
        if (!data || !read_all(c, data, m.len)) { free(data); return 0; }
        if (h) { h->len = 0; keep_text(h, data, m.len); }
        free(data);
    }
    if (m.op == LIST_PID) return send_msg(c, (Msg){ .op = LIST_PID, .id = m.id, .pid = h ? h->pid : 0 }, -1);
    if (m.op == TAKE) {
        if (!h) return send_msg(c, (Msg){ .op = TAKE }, -1);
        h->owner = c;
        if (!send_msg(c, (Msg){ .op = TAKE, .id = h->id, .pid = h->pid, .len = h->len }, h->fd)) return 0;
        if (h->len && !write_all(c, h->text, h->len)) return 0;
        h->len = 0;
    }
    return 1;
}

int32_t ft_keeper_run(const uint8_t *dir) {
    setsid();
    signal(SIGPIPE, SIG_IGN);
    signal(SIGHUP, SIG_IGN);
    // Anything inherited, such as another terminal, would stay open for as long as this runs.
    for (int fd = 3; fd < 4096; fd++) close(fd);
    int probe = dial((const char *)dir);
    if (probe >= 0) { close(probe); return 0; }
    struct sockaddr_un a;
    socket_name((const char *)dir, &a);
    unlink(a.sun_path);
    int door = socket(AF_UNIX, SOCK_STREAM, 0);
    mode_t old = umask(0077);
    int ok = door >= 0 && bind(door, (struct sockaddr *)&a, sizeof a) == 0 && listen(door, 16) == 0;
    umask(old);
    if (!ok) return 1;
    int client[MAX_CLIENTS], clients = 0, idle = 0;
    for (;;) {
        struct pollfd p[1 + MAX_CLIENTS + MAX_HELD];
        Held *who[MAX_HELD];
        int n = 0, readers = 0, kept = 0;
        p[n++] = (struct pollfd){ door, POLLIN, 0 };
        for (int i = 0; i < clients; i++) p[n++] = (struct pollfd){ client[i], POLLIN, 0 };
        for (int i = 0; i < MAX_HELD; i++) {
            if (!held[i].id) continue;
            kept++;
            if (held[i].owner) continue;
            who[readers++] = &held[i];
            p[n++] = (struct pollfd){ held[i].fd, POLLIN, 0 };
        }
        int ready = poll(p, (nfds_t)n, kept || clients ? -1 : 2000);
        if (ready == 0 && !kept && !clients && ++idle >= 5) break;
        if (ready <= 0) continue;
        idle = 0;
        for (int i = 0; i < readers; i++) {
            if (!p[1 + clients + i].revents || who[i]->owner || !who[i]->id) continue;
            uint8_t buf[8192];
            ssize_t got = read(who[i]->fd, buf, sizeof buf);
            if (got > 0) keep_text(who[i], buf, (size_t)got);
            else if (got == 0 || (errno != EAGAIN && errno != EINTR)) let_go(who[i]);
        }
        int before = clients;
        for (int i = before - 1; i >= 0; i--) {
            if (!p[1 + i].revents || serve(client[i])) continue;
            for (int k = 0; k < MAX_HELD; k++) if (held[k].id && held[k].owner == client[i]) held[k].owner = 0;
            close(client[i]);
            client[i] = client[--clients];
        }
        if (p[0].revents) {
            int c = accept(door, NULL, NULL);
            if (c >= 0 && clients < MAX_CLIENTS) { cloexec(c); client[clients++] = c; }
            else if (c >= 0) close(c);
        }
    }
    unlink(a.sun_path);
    return 0;
}

// ---- the app's side ----

static int link_fd = -1;

uint32_t ft_keep_start(const uint8_t *dir) {
    if (link_fd >= 0) return 1;
    signal(SIGPIPE, SIG_IGN);
    if ((link_fd = dial((const char *)dir)) >= 0) return 1;
    char exe[4096];
    self_path(exe, sizeof exe);
    char *argv[] = { exe, "keeper", (char *)dir, NULL };
    posix_spawn_file_actions_t files;
    posix_spawn_file_actions_init(&files);
    posix_spawn_file_actions_addopen(&files, 0, "/dev/null", O_RDONLY, 0);
    posix_spawn_file_actions_addopen(&files, 1, "/dev/null", O_WRONLY, 0);
    posix_spawn_file_actions_addopen(&files, 2, "/dev/null", O_WRONLY, 0);
    pid_t pid;
    int failed = posix_spawn(&pid, exe, &files, NULL, argv, environ);
    posix_spawn_file_actions_destroy(&files);
    if (failed) return 0;
    for (int i = 0; i < 100; i++) {
        usleep(20000);
        if ((link_fd = dial((const char *)dir)) >= 0) return 1;
    }
    return 0;
}

static void tell(Msg m, int fd) {
    if (link_fd >= 0 && !send_msg(link_fd, m, fd)) { close(link_fd); link_fd = -1; }
}

void ft_keep_give(uint64_t id, int32_t fd, int32_t shell) { tell((Msg){ .op = GIVE, .id = id, .pid = shell }, fd); }
void ft_keep_drop(uint64_t id) { tell((Msg){ .op = DROP, .id = id }, -1); }
void ft_keep_note(uint64_t id, const uint8_t *data, uint64_t len) {
    if (len > RING) { data += len - RING; len = RING; }
    tell((Msg){ .op = NOTE, .id = id, .len = len }, -1);
    if (link_fd >= 0) write_all(link_fd, data, len);
}

int32_t ft_keep_pid(uint64_t id) {
    Msg m = {0};
    int fd;
    tell((Msg){ .op = LIST_PID, .id = id }, -1);
    return link_fd >= 0 && recv_msg(link_fd, &m, &fd) ? m.pid : 0;
}

// `text` between single quotes, safe for any shell.
static size_t quote(char *out, size_t at, size_t cap, const char *text) {
    if (at < cap) out[at++] = '\'';
    for (; *text && at + 5 < cap; text++) {
        if (*text == '\'') { memcpy(out + at, "'\\''", 4); at += 4; }
        else out[at++] = *text;
    }
    if (at < cap) out[at++] = '\'';
    return at;
}

uint64_t ft_keep_command(const uint8_t *dir, uint64_t id, uint8_t *out, uint64_t cap) {
    char exe[4096], *o = (char *)out;
    self_path(exe, sizeof exe);
    size_t at = (size_t)snprintf(o, cap, "exec ");
    at = quote(o, at, cap, exe);
    at += (size_t)snprintf(o + at, at < cap ? cap - at : 0, " attach ");
    at = quote(o, at, cap, (const char *)dir);
    int more = at < cap ? snprintf(o + at, cap - at, " %llu", (unsigned long long)id) : -1;
    return more > 0 && at + (size_t)more < cap ? at + (size_t)more : 0;
}

void ft_leave(void) { _exit(0); }

// ---- showing a held session ----

static volatile sig_atomic_t resized;
static void on_resize(int sig) { (void)sig; resized = 1; }

static void match_size(int fd, int shorter) {
    struct winsize w;
    if (ioctl(0, TIOCGWINSZ, &w) != 0) return;
    if (shorter && w.ws_row > 1) w.ws_row--;
    ioctl(fd, TIOCSWINSZ, &w);
}

int32_t ft_attach_run(const uint8_t *dir, uint64_t id) {
    int s = dial((const char *)dir), fd = -1;
    Msg m = {0};
    if (s < 0 || !send_msg(s, (Msg){ .op = TAKE, .id = id }, -1) || !recv_msg(s, &m, &fd) || fd < 0) {
        fputs("This session has ended.\r\n", stdout);
        return 1;
    }
    struct termios was, raw;
    int tty = tcgetattr(0, &was) == 0;
    if (tty) { raw = was; cfmakeraw(&raw); tcsetattr(0, TCSANOW, &raw); }
    for (uint64_t left = m.len; left;) {
        uint8_t buf[8192];
        size_t n = left < sizeof buf ? (size_t)left : sizeof buf;
        if (!read_all(s, buf, n) || !write_all(1, buf, n)) return 1;
        left -= n;
    }
    signal(SIGWINCH, on_resize);
    // A change of size makes full screen programs draw again.
    match_size(fd, 1);
    usleep(60000);
    match_size(fd, 0);
    // Keys waiting to be taken by the program. Output keeps moving while they wait.
    uint8_t in[65536];
    size_t pending = 0;
    for (;;) {
        if (resized) { resized = 0; match_size(fd, 0); }
        struct pollfd p[2] = { { pending < sizeof in ? 0 : -1, POLLIN, 0 }, { fd, (short)(POLLIN | (pending ? POLLOUT : 0)), 0 } };
        if (poll(p, 2, -1) < 0) { if (errno == EINTR) continue; break; }
        if (p[1].revents & (POLLIN | POLLHUP | POLLERR)) {
            uint8_t buf[16384];
            ssize_t n = read(fd, buf, sizeof buf);
            if (n > 0) { if (!write_all(1, buf, (size_t)n)) break; }
            else if (n == 0 || (errno != EAGAIN && errno != EINTR)) { send_msg(s, (Msg){ .op = DROP, .id = id }, -1); break; }
        }
        if (pending && (p[1].revents & POLLOUT)) {
            ssize_t n = write(fd, in, pending);
            if (n > 0) { pending -= (size_t)n; memmove(in, in + n, pending); }
        }
        if (p[0].revents) {
            ssize_t n = read(0, in + pending, sizeof in - pending);
            if (n > 0) pending += (size_t)n;
            else if (n == 0 || (errno != EAGAIN && errno != EINTR)) break;
        }
    }
    if (tty) tcsetattr(0, TCSANOW, &was);
    return 0;
}

void ft_fetch(const uint8_t *url, const uint8_t *file) {
    static pid_t last;
    if (last > 0) waitpid(last, NULL, WNOHANG);
    char *argv[] = { "curl", "-fsS", "--max-time", "20", "-A", "fruit-terminal", "-o", (char *)file, (char *)url, NULL };
    if (posix_spawnp(&last, "curl", NULL, NULL, argv, environ) != 0) last = 0;
}
