const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { options } = require("../win-build.js");
const toolsPackage = require("../package.json");

const root = path.resolve(__dirname, "..");

test("exports the Windows packaging options", () => {
    const built = options("12.34.56");
    const { sanitizePackageJson, ...packagingOptions } = built;
    assert.equal(typeof sanitizePackageJson[0], "function");
    assert.deepEqual(sanitizePackageJson[0]({ name: "Reversi4Color", version: "1.0.0", main: "main.js" }), { name: "Reversi4Color", version: "12.34.56", main: "main.js" });
    assert.deepEqual(packagingOptions, {
        name: "Reversi4Color",
        dir: path.join(root, "docs"),
        out: root,
        icon: path.join(root, "docs/local/icon.ico"),
        platform: "win32",
        arch: "x64",
        electronVersion: toolsPackage.devDependencies.electron,
        overwrite: true,
        asar: false,
        appVersion: "12.34.56",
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
    assert.equal(fs.statSync(options().dir).isDirectory(), true);
    assert.equal(fs.statSync(options().icon).isFile(), true);
});
