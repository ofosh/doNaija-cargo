import mongoose from "mongoose";

/** Every document serializes as `{ id, ...fields }` — no `_id` / `__v` leak to the client. */
mongoose.plugin((schema) => {
  schema.set("toJSON", {
    virtuals: true,
    versionKey: false,
    transform(_doc, ret) {
      ret.id = String(ret._id);
      delete ret._id;
      return ret;
    },
  });
});
