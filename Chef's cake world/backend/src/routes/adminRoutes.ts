import { Router } from 'express';
import {
  getDashboardOverview,
  getCustomers,
  getStoreSettings,
  updateStoreSettings,
  getAuditLogs,
  getStoreAdmins,
  createStoreAdmin,
  updateStoreAdmin,
  deleteStoreAdmin
} from '../controllers/adminController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/rbacMiddleware.js';
import { UserRole } from '../models/User.js';

const router = Router();

router.use(authenticate);
router.use(authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.BRANCH_MANAGER));

router.get('/overview', getDashboardOverview);
router.get('/customers', getCustomers);
router.get('/settings', getStoreSettings);
router.put('/settings', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), updateStoreSettings);
router.get('/audit-logs', authorizeRoles(UserRole.SUPER_ADMIN), getAuditLogs);
router.get('/store-admins', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), getStoreAdmins);
router.post('/store-admins', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), createStoreAdmin);
router.put('/store-admins/:id', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), updateStoreAdmin);
router.delete('/store-admins/:id', authorizeRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN), deleteStoreAdmin);

export default router;

