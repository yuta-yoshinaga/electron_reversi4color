const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const options = require("../win-build.js");
const toolsPackage = require("../package.json");

const root = path.resolve(__dirname, "..");

test("exports the Windows packaging options", () => {
    assert.deepEqual(options, {
        name: "Reversi4Color",
        dir: path.join(root, "docs"),
        out: root,
        icon: path.join(root, "docs/images/favicon.ico"),
        platform: "win32",
        arch: "x64",
        electronVersion: toolsPackage.devDependencies.electron,
        overwrite: true,
        asar: false,
        appVersion: "1.0.0",
        appCopyright: "Copyright (C) 2017 Yuta Yoshinaga.",
        win32metadata: {
            CompanyName: "Y.Y Magic",
            FileDescription: "Reversi4Color",
            OriginalFilename: "Reversi4Color.exe",
            ProductName: "Reversi4Color",
            InternalName: "Reversi4Color",
        },
    });
});

test("packaging source and icon exist", () => {
    assert.equal(fs.statSync(options.dir).isDirectory(), true);
    assert.equal(fs.statSync(options.icon).isFile(), true);
});
