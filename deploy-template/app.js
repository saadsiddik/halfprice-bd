// cPanel "Setup Node.js App" startup file.
// cPanel servers often set HOSTNAME to the machine name (e.g. server123.host.com).
// Next.js uses HOSTNAME internally, and a machine name there causes redirect loops,
// so force it to listen on all interfaces before starting the real server.
process.env.HOSTNAME = "0.0.0.0";
process.env.NODE_ENV = process.env.NODE_ENV || "production";
process.env.AUTH_TRUST_HOST = process.env.AUTH_TRUST_HOST || "true";
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS entry for cPanel/Passenger
require("./server.js");
