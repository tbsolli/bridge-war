import { defineConfig } from "vite";
import { createHash } from "node:crypto";

export default defineConfig({
  plugins: [
    {
      name: "bridge-release",
      apply: "build",
      transformIndexHtml: {
        order: "post",
        handler(html) {
          // Vite has already inserted the hashed script and stylesheet names.
          const id = createHash("sha256")
            .update(html)
            .digest("hex")
            .slice(0, 16);
          return html.replace(
            'data-release="dev"',
            'data-release="' + id + '"',
          );
        },
      },
    },
  ],
});
