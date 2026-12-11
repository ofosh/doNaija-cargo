import mongoose from "mongoose";

/**
 * Every document serializes as `{ id, ...fields }` — no `_id` / `__v` leak to the client.
 * Global plugins run when the model is compiled, i.e. AFTER a schema's own
 * `toJSON` options were set, so a schema's own transform (e.g. User hiding
 * passwordHash) must be kept and run, not overwritten.
 */
mongoose.plugin((schema) => {
  const own = schema.get("toJSON") ?? {};
  const ownTransform = typeof own.transform === "function" ? own.transform : null;
  schema.set("toJSON", {
    virtuals: true,
    ...own,
    versionKey: false,
    transform(doc, ret, options) {
      const out = (ownTransform ? ownTransform(doc, ret, options) : ret) ?? ret;
      if (out._id !== undefined) {
        out.id = String(out._id);
        delete out._id;
      }
      return out;
    },
  });
});
