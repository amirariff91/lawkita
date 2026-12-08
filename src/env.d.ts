/// <reference path="../.astro/types.d.ts" />

declare namespace App {
  interface Locals {
    user: import("@/lib/auth").SessionUser | null;
    session: import("@/lib/auth").SessionInfo | null;
  }
}
