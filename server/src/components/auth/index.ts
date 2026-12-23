// Authentication and roles component.
// Responsibility: registration, login, JWT, roles, e-mail verification, password reset and user profiles.
// Provides: authRouter, authMiddleware, requireRole, adminMiddleware, organizerMiddleware, optionalUser, getUserById, listAdminIds,
//   findUsers, countUsers, updateUserById.
// Requires: notifications (to send verification and password-reset e-mails).
export { default as authRouter } from "./routes";
export {
  authMiddleware, requireRole, adminMiddleware, organizerMiddleware, optionalUser, normalizeRole, SECRET,
} from "./middleware";
export { getUserById, listAdminIds, findUsers, countUsers, updateUserById } from "./users";
