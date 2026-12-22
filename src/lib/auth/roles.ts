/**
 * Role names and where each one lands. No server imports here on purpose:
 * the sign-in form is a client component and needs these, and pulling
 * next/headers into the browser bundle would break the build.
 */
export type Role = "admin" | "organiser" | "judge";

export const HOME: Record<Role, string> = {
  admin: "/admin",
  organiser: "/organiser",
  judge: "/judge",
};

export function isRole(value: unknown): value is Role {
  return value === "admin" || value === "organiser" || value === "judge";
}
