// Text on Macs with an Intel or AMD GPU. There, a shader that calls `discard_fragment` also spoils the pixels
// beside the skipped one, so letters break up. The UI library's shaders skip every empty pixel. On those GPUs
// this file has the same shaders make such a pixel transparent, which looks the same. Apple GPUs are untouched.
#if defined(__x86_64__) || defined(FT_SHADERS_TEST)
#import <Metal/Metal.h>
#import <objc/runtime.h>

static id (*ft_from_data)(id, SEL, dispatch_data_t, NSError **);
static id (*ft_from_source)(id, SEL, NSString *, MTLCompileOptions *, NSError **);

static NSString *ft_swap(NSString *in, NSString *pattern, NSString *with) {
    NSRegularExpression *re = [NSRegularExpression regularExpressionWithPattern:pattern options:NSRegularExpressionAnchorsMatchLines error:nil];
    return [re stringByReplacingMatchesInString:in options:0 range:NSMakeRange(0, in.length) withTemplate:with];
}

// `ft_kept` returns the colour, or nothing at all for a skipped pixel. A struct holds one or two colours.
static NSString *ft_helper(NSString *src, NSString *type) {
    NSString *none = @"select(c%@, float4(0.0f), bool4(skip))", *value = [NSString stringWithFormat:none, @""];
    if (![type isEqual:@"float4"]) {
        NSRange open = [src rangeOfString:[NSString stringWithFormat:@"struct %@ {", type]];
        if (!open.length) return @"";
        NSRange close = [src rangeOfString:@"};" options:0 range:NSMakeRange(open.location, src.length - open.location)];
        if (!close.length) return @"";
        NSRegularExpression *re = [NSRegularExpression regularExpressionWithPattern:@"float4 (\\w+)\\s*\\[\\[" options:0 error:nil];
        NSMutableArray *parts = [NSMutableArray array];
        for (NSTextCheckingResult *m in [re matchesInString:src options:0 range:NSMakeRange(open.location, close.location - open.location)])
            [parts addObject:[NSString stringWithFormat:none, [@"." stringByAppendingString:[src substringWithRange:[m rangeAtIndex:1]]]]];
        value = [NSString stringWithFormat:@"%@ { %@ }", type, [parts componentsJoinedByString:@", "]];
    }
    return [NSString stringWithFormat:@"static inline %@ ft_kept(%@ c, bool skip) { return %@; }\n", type, type, value];
}

// The shaders without `discard_fragment`, or nil if they are not written the way this expects.
static NSString *ft_no_discard(NSString *src) {
    NSRegularExpression *re = [NSRegularExpression regularExpressionWithPattern:@"^fragment (\\w+) \\w+\\([\\s\\S]*?^\\) \\{\\n([\\s\\S]*?)^\\}\\n" options:NSRegularExpressionAnchorsMatchLines error:nil];
    NSMutableString *out = [NSMutableString string];
    NSMutableSet *ready = [NSMutableSet set];
    NSUInteger at = 0;
    for (NSTextCheckingResult *m in [re matchesInString:src options:0 range:NSMakeRange(0, src.length)]) {
        NSString *type = [src substringWithRange:[m rangeAtIndex:1]];
        NSRange body = [m rangeAtIndex:2];
        [out appendString:[src substringWithRange:NSMakeRange(at, m.range.location - at)]];
        if (![ready containsObject:type]) [out appendString:ft_helper(src, type)];
        [ready addObject:type];
        [out appendString:[src substringWithRange:NSMakeRange(m.range.location, body.location - m.range.location)]];
        [out appendString:@"    bool ft_skip = false;\n"];
        NSString *code = ft_swap([src substringWithRange:body], @"\\bdiscard_fragment\\(\\)", @"ft_skip = true");
        [out appendString:ft_swap(code, @"\\breturn\\s+([^;]+);", @"return ft_kept($1, ft_skip);")];
        at = NSMaxRange(body);
    }
    [out appendString:[src substringFromIndex:at]];
    return [out containsString:@"discard_fragment()"] ? nil : out;
}

// No library from the compiled bytes: the UI then builds it from its source, below.
static id ft_library_from_data(id self, SEL cmd, dispatch_data_t data, NSError **error) {
    (void)self; (void)cmd; (void)data;
    if (error) *error = nil;
    return nil;
}

static id ft_library_from_source(id self, SEL cmd, NSString *src, MTLCompileOptions *options, NSError **error) {
    NSString *fixed = [src containsString:@"discard_fragment"] ? ft_no_discard(src) : nil;
    id library = fixed ? ft_from_source(self, cmd, fixed, options, error) : nil;
    if (fixed && !library) NSLog(@"fruit-terminal: shaders for this GPU did not build: %@", error ? *error : nil);
    return library ?: ft_from_source(self, cmd, src, options, error);
}

static void *ft_replace(Class kind, SEL name, IMP with) {
    Method m = class_getInstanceMethod(kind, name);
    if (!m) return NULL;
    IMP old = method_getImplementation(m);
    if (!class_addMethod(kind, name, with, method_getTypeEncoding(m))) method_setImplementation(m, with);
    return (void *)old;
}

__attribute__((constructor)) static void ft_shaders_start(void) {
    @autoreleasepool {
        id<MTLDevice> gpu = MTLCreateSystemDefaultDevice();
        if (!gpu) return;
#ifndef FT_SHADERS_TEST
        if ([gpu supportsFamily:MTLGPUFamilyApple1]) return;
#endif
        Class kind = object_getClass(gpu);
        ft_from_source = (id (*)(id, SEL, NSString *, MTLCompileOptions *, NSError **))ft_replace(kind, @selector(newLibraryWithSource:options:error:), (IMP)ft_library_from_source);
        if (ft_from_source) ft_from_data = (id (*)(id, SEL, dispatch_data_t, NSError **))ft_replace(kind, @selector(newLibraryWithData:error:), (IMP)ft_library_from_data);
    }
}
#endif
