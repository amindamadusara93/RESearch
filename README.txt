Username and password accounts (worker side)

Uses POSTS_KV (already bound). No Google needed. Routes: POST /auth/register, POST /auth/login,
GET /auth/me, POST /auth/logout. Passwords: PBKDF2-SHA256, 100000 iterations, random salt.
Sessions: opaque rs1.* tokens, 30 days, revocable on logout.

NOTE: PBKDF2 with 100000 iterations needs more CPU time than the Workers free plan allows.
If registration or login gives a CPU/timeout error, use the paid Workers plan, or lower AUTH_ITER
(and re-register users, existing hashes store their iteration count).
