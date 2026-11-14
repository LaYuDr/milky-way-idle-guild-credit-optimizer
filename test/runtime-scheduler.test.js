"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const schedulerApi = require("../src/runtime/scheduler.js");

function fakeQueue() {
  const callbacks = new Map();
  let nextId = 1;
  return {
    set(callback) {
      const id = nextId++;
      callbacks.set(id, callback);
      return id;
    },
    clear(id) {
      callbacks.delete(id);
    },
    flush() {
      const queued = Array.from(callbacks.values());
      callbacks.clear();
      for (const callback of queued) callback();
    },
    size: () => callbacks.size
  };
}

test("防抖任务合并高频事件并使用最后一次参数", () => {
  const queue = fakeQueue();
  const calls = [];
  const task = schedulerApi.createDebouncedTask({
    task: (...args) => calls.push(args),
    delay: 120,
    setTimer: queue.set,
    clearTimer: queue.clear
  });

  task.schedule("first");
  task.schedule("second", 2);
  task.schedule("last", 3);
  assert.equal(queue.size(), 1);
  assert.equal(task.pending(), true);
  queue.flush();
  assert.deepEqual(calls, [["last", 3]]);
  assert.equal(task.pending(), false);
});

test("调度器销毁会取消待执行工作且拒绝后续调度", () => {
  const queue = fakeQueue();
  let calls = 0;
  const task = schedulerApi.createDebouncedTask({
    task: () => {
      calls += 1;
    },
    setTimer: queue.set,
    clearTimer: queue.clear
  });

  task.schedule();
  task.dispose();
  queue.flush();
  assert.equal(calls, 0);
  assert.equal(task.disposed(), true);
  assert.equal(task.schedule(), false);
  assert.equal(queue.size(), 0);
});

test("帧任务只占用一帧并可合并强制刷新标志", () => {
  const queue = fakeQueue();
  const calls = [];
  const task = schedulerApi.createFrameTask({
    task: (force) => calls.push(force),
    requestFrame: queue.set,
    cancelFrame: queue.clear,
    merge: (current, next) => Boolean(current || next)
  });

  task.schedule(false);
  task.schedule(true);
  task.schedule(false);
  assert.equal(queue.size(), 1);
  queue.flush();
  assert.deepEqual(calls, [true]);
});

test("持续更新保留首次保存期限，期限执行最后参数且不会重复执行尾随任务", () => {
  const timers = new Map();
  let nextId = 0;
  const calls = [];
  const task = schedulerApi.createDebouncedTask({
    task: (value) => calls.push(value),
    delay: 250,
    maxWait: 2000,
    setTimer(callback, delay) {
      timers.set(++nextId, { callback, delay });
      return nextId;
    },
    clearTimer: (id) => timers.delete(id)
  });
  task.schedule(1);
  const deadline = [...timers.entries()].find(([, timer]) => timer.delay === 2000);
  for (let index = 2; index <= 10; index += 1) task.schedule(index);
  assert.equal(timers.size, 2);
  assert.equal(timers.get(deadline[0]), deadline[1]);
  deadline[1].callback();
  assert.deepEqual(calls, [10]);
  assert.equal(timers.size, 0);
  assert.equal(task.flush(), false);
});

test("离开页面时立即保存一次，取消或销毁后不会写入旧缓存", () => {
  const queue = fakeQueue();
  const calls = [];
  const task = schedulerApi.createDebouncedTask({
    task: (value) => calls.push(value),
    maxWait: 2000,
    setTimer: queue.set,
    clearTimer: queue.clear
  });
  task.schedule("latest");
  assert.equal(task.flush(), true);
  assert.deepEqual(calls, ["latest"]);
  assert.equal(queue.size(), 0);
  task.schedule("cancelled");
  task.cancel();
  assert.equal(task.flush(), false);
  task.schedule("disposed");
  task.dispose();
  assert.equal(task.flush(), false);
  queue.flush();
  assert.deepEqual(calls, ["latest"]);
});
