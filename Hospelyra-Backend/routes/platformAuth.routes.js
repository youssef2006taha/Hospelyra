import { Router } from "express";
import { currentAccount, login, logout } from "../controllers/platformAuth.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize, PLATFORM_ROLES } from "../middleware/authorization.js";
import { loginRateLimit } from "../middleware/loginRateLimit.js";
import { validateBody } from "../middleware/validateBody.js";
import { platformLoginSchema } from "../validators/auth.validator.js";

const router = Router();

router.post("/login", loginRateLimit, validateBody(platformLoginSchema), login);
router.get("/me", authenticate, authorize(...PLATFORM_ROLES), currentAccount);
router.post("/logout", authenticate, authorize(...PLATFORM_ROLES), logout);

export default router;
