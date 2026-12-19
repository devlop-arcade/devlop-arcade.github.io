// Runs only inside the sender test subprocess. No HTTPS request leaves the process.
import https from "node:https";
import { EventEmitter } from "node:events";
import assert from "node:assert/strict";
https.request = (opts, cb) => {
  const req = new EventEmitter();
  req.write = (body) => {
    assert.equal(opts.hostname, "web.push.apple.com");
    assert.match(opts.headers.Authorization, /^vapid /);
    assert.equal(opts.headers["Content-Encoding"], "aes128gcm");
    assert.ok(Buffer.isBuffer(body) && !body.includes('{"type":"test"}'));
    console.log("Encrypted fixture verified");
  };
  req.end = () => {
    const res = new EventEmitter();
    res.statusCode = 410;
    cb(res);
    res.emit("end");
  };
  return req;
};
