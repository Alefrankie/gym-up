import { test } from "node:test";
import assert from "node:assert/strict";
import { latestVersion, publishRelease } from "./release-git.mjs";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("chooses the highest published stable version, including unmerged tags", () => {
  assert.equal(latestVersion("0.31.0", "v0.9.0\nv0.32.0\nv0.31.0\nv1.0.0-beta"), "0.32.0");
  assert.equal(latestVersion("0.33.0", "v0.32.0"), "0.33.0");
  assert.equal(latestVersion("0.9.0", "v0.10.0"), "0.10.0");
});

test("merges remote commits while tagging the deployed commit and publishes both refs atomically", () => {
  const calls = [];
  const env = { GH_TOKEN: "test" };
  publishRelease((command, args, opts) => {
    calls.push(opts === undefined ? [command, args] : [command, args, opts]);
    if (args[0] === "rev-parse") return "abc1234";
    return "";
  }, "0.33.0", env);
  assert.deepEqual(calls, [
    ["git", ["rev-parse", "HEAD"], { capture: true }],
    ["git", ["fetch", "origin", "main"], { env }],
    ["git", ["merge", "--no-edit", "origin/main"], { env }],
    ["git", ["tag", "-a", "v0.33.0", "-m", "v0.33.0", "abc1234"]],
    ["git", ["push", "--atomic", "origin", "HEAD:refs/heads/main", "refs/tags/v0.33.0"], { env }],
  ]);
});

test("a merge conflict stops before creating or pushing a tag", () => {
  const calls = [];
  assert.throws(() => publishRelease((_command, args) => {
    calls.push(args[0]);
    if (args[0] === "rev-parse") return "abc1234";
    if (args[0] === "merge") throw new Error("conflict");
  }, "0.33.0", {}), /conflict/);
  assert.deepEqual(calls, ["rev-parse", "fetch", "merge"]);
});

test("real Git keeps concurrent source changes ahead of the release tag and rejects a racing tag atomically", () => {
  const root = mkdtempSync(join(tmpdir(), "gym-up-release-test-"));
  const remote = join(root, "remote.git");
  const source = join(root, "source");
  const release = join(root, "release");
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "Release test", GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Release test", GIT_COMMITTER_EMAIL: "test@example.com",
    GIT_CONFIG_NOSYSTEM: "1",
  };
  const git = (cwd, args) => execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  try {
    git(root, ["init", "--bare", "--initial-branch=main", remote]);
    git(root, ["clone", remote, source]);
    writeFileSync(join(source, "version.txt"), "1");
    writeFileSync(join(source, "generated.txt"), "original");
    git(source, ["add", "."]);
    git(source, ["commit", "-m", "initial"]);
    git(source, ["push", "origin", "main"]);

    // Fast-forward release when nothing landed concurrently: linear history, tag on main.
    git(root, ["clone", remote, release]);
    writeFileSync(join(release, "version.txt"), "1.1");
    git(release, ["commit", "-am", "release 0.1.1"]);
    publishRelease((_command, args) => git(release, args), "0.1.1", env);
    assert.equal(git(remote, ["rev-parse", "main"]), git(remote, ["rev-parse", "v0.1.1^{}"]));

    // Concurrent source change lands while the next release builds.
    git(source, ["pull", "--ff-only", "origin", "main"]);
    writeFileSync(join(release, "version.txt"), "2");
    git(release, ["commit", "-am", "release 0.2.0"]);
    const deployedSha = git(release, ["rev-parse", "HEAD"]);
    // Android/worker builds can modify tracked generated files after the
    // version commit has been staged. Preserve them without publishing them.
    writeFileSync(join(release, "generated.txt"), "build output");
    writeFileSync(join(source, "source.txt"), "concurrent source change");
    git(source, ["add", "."]);
    git(source, ["commit", "-m", "feat(app): concurrent source"]);
    git(source, ["push", "origin", "main"]);

    publishRelease((_command, args) => git(release, args), "0.2.0", env);
    assert.equal(git(release, ["show", "HEAD:source.txt"]), "concurrent source change");
    assert.equal(readFileSync(join(release, "generated.txt"), "utf8"), "build output");
    assert.equal(git(remote, ["show", "main:generated.txt"]), "original");
    assert.equal(git(remote, ["show", "main:version.txt"]), "2");
    // Tag points to the commit that was actually built, NOT the merge commit containing source.txt.
    assert.equal(git(remote, ["rev-parse", "v0.2.0^{}"]), deployedSha);
    assert.notEqual(git(remote, ["rev-parse", "main"]), deployedSha);
    assert.equal(git(remote, ["describe", "--tags", "--abbrev=0", "--match", "v*", "main"]), "v0.2.0");
    // The queued release run must still see the concurrent commit and its changed files.
    assert.match(git(remote, ["log", "--format=%s", "v0.2.0..main"]), /feat\(app\): concurrent source/);
    assert.equal(git(remote, ["diff", "--name-only", "v0.2.0..main"]), "source.txt");

    // Race after fetch: atomic push rejects BOTH main and the new tag.
    writeFileSync(join(release, "version.txt"), "3");
    git(release, ["add", "version.txt"]);
    git(release, ["commit", "-m", "next release"]);
    assert.throws(() => publishRelease((_command, args) => {
      if (args[0] === "push") {
        git(source, ["pull", "--rebase", "origin", "main"]);
        writeFileSync(join(source, "source.txt"), "another source change");
        git(source, ["commit", "-am", "race after fetch"]);
        git(source, ["push", "origin", "main"]);
      }
      return git(release, args);
    }, "0.3.0", env));
    assert.equal(git(remote, ["tag", "--list", "v0.3.0"]), "");
    assert.equal(git(remote, ["show", "main:source.txt"]), "another source change");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
