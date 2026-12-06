import { Response } from 'express';
import { Order, OrderStatus, PaymentStatus } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User, UserRole } from '../models/User.js';
import { Branch } from '../models/Branch.js';
import { Settings } from '../models/Settings.js';
import { AuditLog } from '../models/AuditLog.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';

export const getDashboardOverview = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalOrders,
      todayOrders,
      pendingOrders,
      confirmedOrders,
      preparingOrders,
      deliveredOrders,
      cancelledOrders,
      allOrders,
      totalProducts,
      totalCustomers,
      branches
    ] = await Promise.all([
      Order.countDocuments(),
      Order.countDocuments({ createdAt: { $gte: today } }),
      Order.countDocuments({ orderStatus: OrderStatus.PENDING }),
      Order.countDocuments({ orderStatus: OrderStatus.CONFIRMED }),
      Order.countDocuments({ orderStatus: OrderStatus.PREPARING }),
      Order.countDocuments({ orderStatus: OrderStatus.DELIVERED }),
      Order.countDocuments({ orderStatus: OrderStatus.CANCELLED }),
      Order.find({ paymentStatus: PaymentStatus.PAID }).select('totalAmount branch createdAt'),
      Product.countDocuments({ isActive: true }),
      User.countDocuments({ role: UserRole.CUSTOMER }),
      Branch.find({ isActive: true }).select('name branchCode city')
    ]);

    // Total revenue
    const totalRevenue = allOrders.reduce((acc, order) => acc + (order.totalAmount || 0), 0);

    // Branch-wise revenue breakdown
    const branchRevenueMap: Record<string, { name: string; revenue: number; orderCount: number }> = {};
    for (const b of branches) {
      branchRevenueMap[b._id.toString()] = { name: b.name, revenue: 0, orderCount: 0 };
    }

    for (const ord of allOrders) {
      const bId = ord.branch?.branchId?.toString();
      if (bId && branchRevenueMap[bId]) {
        branchRevenueMap[bId].revenue += ord.totalAmount;
        branchRevenueMap[bId].orderCount += 1;
      }
    }

    // Recent 10 orders
    const recentOrders = await Order.find().sort({ createdAt: -1 }).limit(10);

    // Top selling products
    const bestSellers = await Product.find({ isActive: true }).sort({ averageRating: -1, reviewCount: -1 }).limit(5);

    res.status(200).json({
      success: true,
      stats: {
        totalOrders,
        todayOrders,
        pendingOrders,
        confirmedOrders,
        preparingOrders,
        deliveredOrders,
        cancelledOrders,
        totalRevenue,
        totalProducts,
        totalCustomers
      },
      branchPerformance: Object.values(branchRevenueMap),
      recentOrders,
      bestSellers
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error compiling dashboard overview' });
  }
};

export const getCustomers = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const customers = await User.find({ role: UserRole.CUSTOMER }).select('-password').sort({ createdAt: -1 });
    res.status(200).json({ success: true, customers });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching customers' });
  }
};

export const getStoreSettings = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({});
    }
    res.status(200).json({ success: true, settings });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching store settings' });
  }
};

export const updateStoreSettings = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create(req.body);
    } else {
      settings = await Settings.findByIdAndUpdate(settings._id, req.body, { new: true });
    }
    res.status(200).json({ success: true, message: 'Settings updated successfully', settings });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating settings' });
  }
};

export const getAuditLogs = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
    res.status(200).json({ success: true, logs });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error retrieving audit logs' });
  }
};

export const getStoreAdmins = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const admins = await User.find({
      role: { $in: [UserRole.BRANCH_MANAGER, UserRole.BRANCH_STAFF] }
    })
      .select('-password')
      .populate('branchId', 'name branchCode city')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, storeAdmins: admins });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching store admins' });
  }
};

export const createStoreAdmin = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, email, phone, password, branchCode, role = UserRole.BRANCH_MANAGER, isActive = true } = req.body;

    if (!name || !email || !phone || !password || !branchCode) {
      res.status(400).json({
        success: false,
        message: 'Name, email, phone, password, and assigned branch code are required.'
      });
      return;
    }

    const cleanCode = String(branchCode).toUpperCase().trim();
    const branchDoc = await Branch.findOne({ branchCode: cleanCode });

    const existing = await User.findOne({
      $or: [{ email: String(email).toLowerCase().trim() }, { phone: String(phone).trim() }]
    });

    if (existing) {
      res.status(400).json({ success: false, message: 'A user with this email or phone already exists.' });
      return;
    }

    const storeAdmin = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      phone: String(phone).trim(),
      password: String(password),
      role: role === UserRole.BRANCH_STAFF ? UserRole.BRANCH_STAFF : UserRole.BRANCH_MANAGER,
      branchId: branchDoc?._id || null,
      branchCode: cleanCode,
      isActive: Boolean(isActive)
    });

    const sanitized = await User.findById(storeAdmin._id).select('-password').populate('branchId', 'name branchCode city');
    res.status(201).json({ success: true, message: 'Store admin assigned successfully.', storeAdmin: sanitized });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Error assigning store admin' });
  }
};

export const updateStoreAdmin = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, email, phone, password, branchCode, role, isActive } = req.body;

    const user = await User.findById(id).select('+password');
    if (!user) {
      res.status(404).json({ success: false, message: 'Store admin account not found' });
      return;
    }

    if (name !== undefined) user.name = String(name).trim();
    if (email !== undefined) user.email = String(email).toLowerCase().trim();
    if (phone !== undefined) user.phone = String(phone).trim();
    if (isActive !== undefined) user.isActive = Boolean(isActive);
    if (role && [UserRole.BRANCH_MANAGER, UserRole.BRANCH_STAFF].includes(role)) {
      user.role = role;
    }
    if (branchCode !== undefined) {
      const cleanCode = String(branchCode).toUpperCase().trim();
      const branchDoc = await Branch.findOne({ branchCode: cleanCode });
      user.branchCode = cleanCode;
      user.branchId = branchDoc?._id || undefined;
    }
    if (password && String(password).trim().length >= 6) {
      user.password = String(password).trim();
    }

    await user.save();
    const sanitized = await User.findById(user._id).select('-password').populate('branchId', 'name branchCode city');
    res.status(200).json({ success: true, message: 'Store admin updated successfully.', storeAdmin: sanitized });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Error updating store admin' });
  }
};

export const deleteStoreAdmin = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: 'Store admin account not found' });
      return;
    }
    res.status(200).json({ success: true, message: 'Store admin unassigned and removed.' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error removing store admin' });
  }
};

