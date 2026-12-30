# Lemon Bay build

Run these commands from the project root using Node 24 or later. The compiler is optional. It reads the same modules that the local preview runs directly.

```sh
npm install --prefix ship --no-package-lock --no-fund --no-audit
node ship/pack.mjs . dist --mangle --tuples --mixed-profiles --shader-pool --webgl-enums
node dist/play.mjs 4197
```

The destination must be new. Open the [village](http://127.0.0.1:4197/#town), [gallery](http://127.0.0.1:4197/atelier/) or [fitting room](http://127.0.0.1:4197/atelier/wardrobe.html). A saved company belongs to the browser, host and port. Use the same origin to retain existing progress. The loopback server ships with the release and has no npm dependencies. It offers Brotli or uncompressed responses, with validators for return visits. Restart the server when replacing a release.

For a normal HTTP static root add `--plain`. Omit all five optimization flags for the generic bundler. Use `--fast` to skip Terser and reduce compression for local development. Use `--separate-licenses` to retain both font notices separately.

On a static host, revalidate cached files or use a versioned directory for each release. The bundler names chunks before the final compression passes. Different build flags can produce different JavaScript under the same filename. The supplied server checks file contents.

The packer reads the import map, script entry points, CSS URLs and font licenses. It preloads the static graph. Optional building designs stay behind the gallery and mix preview. Compression totals exclude HTTP headers. The complete site counts the overlapping routes, lazy chunks and licenses once. The launcher is counted separately. The village total includes both fonts. Browsers can defer Nunito until a panel or message uses it.

Node supplies the default Brotli encoder. If you also have the separate Lemon Bay Brotli tool, build it following its README and run the optional second pass on the compressed directory. Choose a fresh output path. Stop the previous server before reusing its port.

```sh
node /path/to/encoder/compress.mjs dist release --small-window
node /path/to/encoder/check.mjs dist release
node release/play.mjs 4197
```

## Checked source family

The optional `--mangle` profile targets Lemon Bay's custom renderer and reduced Three build. It shortens the internal names in three-properties.txt, shortens declared shader symbols while protecting shader interfaces and untouched literal fragments, and gives the most common standard Math operations short module-local bindings in large chunks. This keeps the application as ordinary ES modules. The compiler never evaluates generated code in the browser.

Keep dynamic lookups, browser properties, shader links and saved state fields outside the member list. Recheck the release after changing the game. In particular compare a source-format company with the packaged save and test the gallery, alternate mixes, WebAssembly fallback, and each shader family. With the static noise fallback import the renderer and engine can share one chunk without fetching an extra JS module on restricted clients.

## Optional tuple indexing

Add `--tuples` to compile short coordinate, profile and placement bindings as direct slot reads and common symmetric integer loops as counted loops. The renderer and JavaScript engine need no runtime options. This pass affects only scenery, game/actors and game/objects. These files currently destructure ordinary arrays and tuples from standard map and array entries. Review any new destructuring that uses an iterator, string, generator, set, custom iterable or nonstandard array before using the pass. Omit the flag to retain ordinary iterator semantics.

## Optional geometry profiles

Add `--profiles` to store repeated rows of numeric model coordinates in compact tables in the large JavaScript chunks. The compiler verifies every value and row length against the original literals. It skips mixed expressions, negative zero and values outside the exact range. A small reader creates fresh arrays each time a profile is used, preserving independent edits by the mesh builders. The `--fast` build skips the profile pass.

Use `--mixed-profiles` in place of `--profiles` to include coordinate rows with expressions or values outside the table, when more than two thirds of the entries are exact numeric literals. The original JavaScript computes these values from left to right. The reader restores their positions in fresh rows. The compiler verifies every literal and argument position before writing a bundle. It leaves sparse rows, spread elements and constructor targets alone. Neither option changes the editor sources. The regular `--profiles` pass remains available.

## Optional shader compression

Add `--shader-pool` to collect the long, static shader strings into one table per large module. The compiler verifies the expanded strings against the original values. The browser expands the table once when importing the module. The table preserves shader line endings, operators and preprocessor directives. Dynamic template spans stay in place. It works with either geometry profile. The fast build skips the pass.

## Optional WebGL constants

Use `--webgl-enums` to replace direct reads such as `gl.ARRAY_BUFFER` with the WebGL 2 numeric values in the renderer and the two scenery passes. Hardware limits and sample counts still come from the active context. The pass recognizes the name `gl` syntactically. Review new bindings, writes and test doubles in `engine.js`, `scenery/raster.js` and `scenery/render.js` before using the option. Keep `gl` reserved for the WebGL context in those files. When checking a release with a mock context, use numeric enums and native mask bits.

The `--mangle` pass also favors short lowercase identifiers in large chunks. Recheck quoted or computed access when changing the internal property list.
