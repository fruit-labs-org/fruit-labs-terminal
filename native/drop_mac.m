#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#include "drop.h"

void *blood_mac_nswindow(uint64_t host);

static char ft_host_key;

static NSDictionary *ft_only_files(void) { return @{ NSPasteboardURLReadingFileURLsOnlyKey: @YES }; }

static uint64_t ft_host_of(NSView *view) { return [objc_getAssociatedObject(view, &ft_host_key) unsignedLongLongValue]; }

static void ft_add_files(uint64_t host, NSPoint p, NSArray<NSURL *> *urls) {
    NSMutableData *out = [NSMutableData dataWithBytes:"f" length:1];
    for (NSURL *url in urls) {
        // A file reference such as file:///.file/id=1 becomes a real path.
        const char *path = (url.filePathURL ?: url).fileSystemRepresentation;
        if (path) [out appendBytes:path length:strlen(path) + 1];
    }
    if (out.length > 1) ft_drop_add(host, (float)p.x, (float)p.y, out.bytes, out.length);
}

// A picture dragged out of a browser or Photos is not a file yet. macOS empties this folder by itself.
static NSURL *ft_new_folder(void) {
    NSString *path = [NSTemporaryDirectory() stringByAppendingPathComponent:[@"fruit-terminal-drops/" stringByAppendingString:[NSUUID.UUID.UUIDString substringToIndex:8]]];
    NSDictionary *mine = @{ NSFilePosixPermissions: @0700 };
    return [NSFileManager.defaultManager createDirectoryAtPath:path withIntermediateDirectories:YES attributes:mine error:nil] ? [NSURL fileURLWithPath:path isDirectory:YES] : nil;
}

static NSData *ft_png(NSPasteboard *pb) {
    NSData *png = [pb dataForType:NSPasteboardTypePNG];
    if (png) return png;
    NSData *tiff = [pb dataForType:NSPasteboardTypeTIFF];
    return tiff ? [[NSBitmapImageRep imageRepWithData:tiff] representationUsingType:NSBitmapImageFileTypePNG properties:@{}] : nil;
}

static BOOL ft_add_png(uint64_t host, NSPoint p, NSData *png) {
    NSURL *folder = png ? ft_new_folder() : nil, *file = [folder URLByAppendingPathComponent:@"image.png"];
    if (!file || ![png writeToURL:file atomically:YES]) return NO;
    ft_add_files(host, p, @[file]);
    return YES;
}

static NSDragOperation ft_entered(NSView *self, SEL cmd, id<NSDraggingInfo> info) {
    (void)self; (void)cmd;
    return info.draggingSourceOperationMask & NSDragOperationCopy ? NSDragOperationCopy : info.draggingSourceOperationMask & NSDragOperationGeneric;
}

static BOOL ft_prepare(NSView *self, SEL cmd, id<NSDraggingInfo> info) { (void)self; (void)cmd; (void)info; return YES; }

static BOOL ft_perform(NSView *self, SEL cmd, id<NSDraggingInfo> info) {
    (void)cmd;
    uint64_t host = ft_host_of(self);
    if (!host) return NO;
    NSPasteboard *pb = info.draggingPasteboard;
    NSPoint p = [self convertPoint:info.draggingLocation fromView:nil];
    BOOL taken = NO;
    NSArray *urls = [pb readObjectsForClasses:@[NSURL.class] options:ft_only_files()];
    if (urls.count) {
        ft_add_files(host, p, urls);
        taken = YES;
    }
    NSArray<NSFilePromiseReceiver *> *promises = taken ? nil : [pb readObjectsForClasses:@[NSFilePromiseReceiver.class] options:nil];
    NSURL *folder = promises.count ? ft_new_folder() : nil;
    if (folder) {
        // The other app writes the files now. If it cannot, the picture itself is the second choice.
        NSData *png = ft_png(pb);
        NSOperationQueue *queue = [NSOperationQueue new];
        for (NSFilePromiseReceiver *promise in promises) {
            [promise receivePromisedFilesAtDestination:folder options:@{} operationQueue:queue reader:^(NSURL *url, NSError *error) {
                dispatch_async(dispatch_get_main_queue(), ^{
                    if (!error) ft_add_files(host, p, @[url]);
                    else if (png) (void)ft_add_png(host, p, png);
                });
            }];
        }
        taken = YES;
    }
    if (!taken) taken = ft_add_png(host, p, ft_png(pb));
    if (!taken) {
        NSString *text = [pb stringForType:NSPasteboardTypeString];
        NSData *bytes = [[@"t" stringByAppendingString:text ?: @""] dataUsingEncoding:NSUTF8StringEncoding];
        if (bytes.length > 1) {
            ft_drop_add(host, (float)p.x, (float)p.y, bytes.bytes, bytes.length);
            taken = YES;
        }
    }
    if (taken) {
        [NSApp activateIgnoringOtherApps:YES];
        [self.window makeKeyAndOrderFront:nil];
    }
    return taken;
}

// The Caps Lock badge by the cursor belongs to the text input system, which the UI library never tells
// about modifier keys. Without this the badge can stay after Caps Lock is off.
static void ft_flags(NSView *self, SEL cmd, NSEvent *event) {
    (void)cmd;
    [self.inputContext handleEvent:event];
}

static NSView *ft_find_view(NSView *in, Class kind) {
    if ([in isKindOfClass:kind]) return in;
    for (NSView *sub in in.subviews) {
        NSView *found = ft_find_view(sub, kind);
        if (found) return found;
    }
    return nil;
}

// Lets this window take drops. 0 while it has no native window.
uint32_t ft_drop_enable(uint64_t host) {
    @autoreleasepool {
        NSWindow *window = (__bridge NSWindow *)blood_mac_nswindow(host);
        Class kind = objc_getClass("UiMetalView");
        NSView *view = window && kind ? ft_find_view(window.contentView, kind) : nil;
        if (!view) return 0;
        static dispatch_once_t once;
        dispatch_once(&once, ^{
            NSString *drag = [NSString stringWithFormat:@"%s@:@", @encode(NSDragOperation)], *yes = [NSString stringWithFormat:@"%s@:@", @encode(BOOL)];
            class_addMethod(kind, @selector(flagsChanged:), (IMP)ft_flags, "v@:@");
            class_addMethod(kind, @selector(draggingEntered:), (IMP)ft_entered, drag.UTF8String);
            class_addMethod(kind, @selector(draggingUpdated:), (IMP)ft_entered, drag.UTF8String);
            class_addMethod(kind, @selector(prepareForDragOperation:), (IMP)ft_prepare, yes.UTF8String);
            class_addMethod(kind, @selector(performDragOperation:), (IMP)ft_perform, yes.UTF8String);
        });
        objc_setAssociatedObject(view, &ft_host_key, @(host), OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        NSArray *types = @[NSPasteboardTypeFileURL, NSPasteboardTypePNG, NSPasteboardTypeTIFF, NSPasteboardTypeString];
        [view registerForDraggedTypes:[types arrayByAddingObjectsFromArray:NSFilePromiseReceiver.readableDraggedTypes]];
        return 1;
    }
}
