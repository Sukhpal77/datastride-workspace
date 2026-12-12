type LogFields = Record<string, string | number | boolean | undefined>;
// Allowlisted fields prevent accidental password, bearer URL, or content logging.
const allowed = new Set([
  "requestId",
  "operationId",
  "errorType",
  "errorCode",
  "status",
  "durationMs",
  "attempts",
  "port",
]);
export const logger = {
  info(event: string, fields: LogFields = {}) {
    console.log(
      JSON.stringify({
        event,
        ...Object.fromEntries(
          Object.entries(fields).filter(([key]) => allowed.has(key)),
        ),
      }),
    );
  },
  error(event: string, fields: LogFields = {}) {
    console.error(
      JSON.stringify({
        event,
        ...Object.fromEntries(
          Object.entries(fields).filter(([key]) => allowed.has(key)),
        ),
      }),
    );
  },
};
