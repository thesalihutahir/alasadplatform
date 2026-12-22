// pdf.js 4 calls Promise.withResolvers, which phones on older Chrome (<119) and
// iOS Safari (<17.4) do not have. Load this before react-pdf / pdfjs-dist.
if (typeof Promise !== 'undefined' && typeof Promise.withResolvers !== 'function') {
    Promise.withResolvers = function withResolvers() {
        let resolve;
        let reject;
        const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
        return { promise, resolve, reject };
    };
}
