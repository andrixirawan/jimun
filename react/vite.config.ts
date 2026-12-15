import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite-plus";

export default defineConfig(({ mode }) => {
  const { LARAVEL_API_ORIGIN = "http://127.0.0.1:8000" } = loadEnv(
    mode,
    process.cwd(),
    "LARAVEL_",
  );

  return {
    plugins: [tailwindcss(), reactRouter()],
    resolve: {
      tsconfigPaths: true,
    },
    server: {
      port: 5174,
      proxy: {
        "^/api(?:/|\\?|$)": {
          target: LARAVEL_API_ORIGIN,
          changeOrigin: true,
        },
      },
    },
  };
});
