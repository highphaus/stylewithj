"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteStoreAdmin = exports.updateStoreAdmin = exports.createStoreAdmin = exports.getStoreAdmins = exports.getAuditLogs = exports.updateStoreSettings = exports.getStoreSettings = exports.getCustomers = exports.getDashboardOverview = void 0;
const Order_js_1 = require("../models/Order.js");
const Product_js_1 = require("../models/Product.js");
const User_js_1 = require("../models/User.js");
const Branch_js_1 = require("../models/Branch.js");
const Settings_js_1 = require("../models/Settings.js");
const AuditLog_js_1 = require("../models/AuditLog.js");
const getDashboardOverview = async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const [statusSummary, todayOrders, revenueByBranch, totalProducts, totalCustomers, branches, recentOrders, bestSellers] = await Promise.all([
            Order_js_1.Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
            Order_js_1.Order.countDocuments({ createdAt: { $gte: today } }),
            Order_js_1.Order.aggregate([
                { $match: { paymentStatus: Order_js_1.PaymentStatus.PAID } },
                { $group: { _id: '$branch.branchId', revenue: { $sum: '$totalAmount' }, orderCount: { $sum: 1 } } }
            ]),
            Product_js_1.Product.countDocuments({ isActive: true }),
            User_js_1.User.countDocuments({ role: User_js_1.UserRole.CUSTOMER }),
            Branch_js_1.Branch.find({ isActive: true }).select('name branchCode city').lean(),
            Order_js_1.Order.find().select('-timeline -__v').sort({ createdAt: -1 }).limit(10).lean(),
            Product_js_1.Product.find({ isActive: true }).select('name slug basePrice images averageRating reviewCount').sort({ averageRating: -1, reviewCount: -1 }).limit(5).lean()
        ]);
        const statusCounts = {};
        let totalOrders = 0;
        for (const row of statusSummary) {
            statusCounts[row._id] = row.count;
            totalOrders += row.count;
        }
        const pendingOrders = statusCounts[Order_js_1.OrderStatus.PENDING] || 0;
        const confirmedOrders = statusCounts[Order_js_1.OrderStatus.CONFIRMED] || 0;
        const preparingOrders = statusCounts[Order_js_1.OrderStatus.PREPARING] || 0;
        const deliveredOrders = statusCounts[Order_js_1.OrderStatus.DELIVERED] || 0;
        const cancelledOrders = statusCounts[Order_js_1.OrderStatus.CANCELLED] || 0;
        const revenueMap = new Map(revenueByBranch.map((r) => [String(r._id), r]));
        let totalRevenue = 0;
        const branchPerformance = branches.map((b) => {
            const stats = revenueMap.get(b._id.toString());
            const rev = stats?.revenue || 0;
            totalRevenue += rev;
            return {
                name: b.name,
                revenue: rev,
                orderCount: stats?.orderCount || 0
            };
        });
        res.set('Cache-Control', 'private, no-store');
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
            branchPerformance,
            recentOrders,
            bestSellers
        });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error compiling dashboard overview' });
    }
};
exports.getDashboardOverview = getDashboardOverview;
const getCustomers = async (req, res) => {
    try {
        const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
        const customers = await User_js_1.User.find({ role: User_js_1.UserRole.CUSTOMER })
            .select('-password -__v')
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean();
        res.status(200).json({ success: true, customers });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error fetching customers' });
    }
};
exports.getCustomers = getCustomers;
const getStoreSettings = async (req, res) => {
    try {
        let settings = await Settings_js_1.Settings.findOne();
        if (!settings) {
            settings = await Settings_js_1.Settings.create({});
        }
        res.status(200).json({ success: true, settings });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error fetching store settings' });
    }
};
exports.getStoreSettings = getStoreSettings;
const updateStoreSettings = async (req, res) => {
    try {
        let settings = await Settings_js_1.Settings.findOne();
        if (!settings) {
            settings = await Settings_js_1.Settings.create(req.body);
        }
        else {
            settings = await Settings_js_1.Settings.findByIdAndUpdate(settings._id, req.body, { new: true });
        }
        res.status(200).json({ success: true, message: 'Settings updated successfully', settings });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error updating settings' });
    }
};
exports.updateStoreSettings = updateStoreSettings;
const getAuditLogs = async (req, res) => {
    try {
        const logs = await AuditLog_js_1.AuditLog.find().sort({ createdAt: -1 }).limit(100);
        res.status(200).json({ success: true, logs });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error retrieving audit logs' });
    }
};
exports.getAuditLogs = getAuditLogs;
const getStoreAdmins = async (req, res) => {
    try {
        const admins = await User_js_1.User.find({
            role: { $in: [User_js_1.UserRole.BRANCH_MANAGER, User_js_1.UserRole.BRANCH_STAFF] }
        })
            .select('-password')
            .populate('branchId', 'name branchCode city')
            .sort({ createdAt: -1 });
        res.status(200).json({ success: true, storeAdmins: admins });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error fetching store admins' });
    }
};
exports.getStoreAdmins = getStoreAdmins;
const createStoreAdmin = async (req, res) => {
    try {
        const { name, email, phone, password, branchCode, role = User_js_1.UserRole.BRANCH_MANAGER, isActive = true } = req.body;
        if (!name || !email || !phone || !password || !branchCode) {
            res.status(400).json({
                success: false,
                message: 'Name, email, phone, password, and assigned branch code are required.'
            });
            return;
        }
        const cleanCode = String(branchCode).toUpperCase().trim();
        const branchDoc = await Branch_js_1.Branch.findOne({ branchCode: cleanCode });
        const existing = await User_js_1.User.findOne({
            $or: [{ email: String(email).toLowerCase().trim() }, { phone: String(phone).trim() }]
        });
        if (existing) {
            res.status(400).json({ success: false, message: 'A user with this email or phone already exists.' });
            return;
        }
        const storeAdmin = await User_js_1.User.create({
            name: String(name).trim(),
            email: String(email).toLowerCase().trim(),
            phone: String(phone).trim(),
            password: String(password),
            role: role === User_js_1.UserRole.BRANCH_STAFF ? User_js_1.UserRole.BRANCH_STAFF : User_js_1.UserRole.BRANCH_MANAGER,
            branchId: branchDoc?._id || null,
            branchCode: cleanCode,
            isActive: Boolean(isActive)
        });
        const sanitized = await User_js_1.User.findById(storeAdmin._id).select('-password').populate('branchId', 'name branchCode city');
        res.status(201).json({ success: true, message: 'Store admin assigned successfully.', storeAdmin: sanitized });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Error assigning store admin' });
    }
};
exports.createStoreAdmin = createStoreAdmin;
const updateStoreAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email, phone, password, branchCode, role, isActive } = req.body;
        const user = await User_js_1.User.findById(id).select('+password');
        if (!user) {
            res.status(404).json({ success: false, message: 'Store admin account not found' });
            return;
        }
        if (name !== undefined)
            user.name = String(name).trim();
        if (email !== undefined)
            user.email = String(email).toLowerCase().trim();
        if (phone !== undefined)
            user.phone = String(phone).trim();
        if (isActive !== undefined)
            user.isActive = Boolean(isActive);
        if (role && [User_js_1.UserRole.BRANCH_MANAGER, User_js_1.UserRole.BRANCH_STAFF].includes(role)) {
            user.role = role;
        }
        if (branchCode !== undefined) {
            const cleanCode = String(branchCode).toUpperCase().trim();
            const branchDoc = await Branch_js_1.Branch.findOne({ branchCode: cleanCode });
            user.branchCode = cleanCode;
            user.branchId = branchDoc?._id || undefined;
        }
        if (password && String(password).trim().length >= 6) {
            user.password = String(password).trim();
        }
        await user.save();
        const sanitized = await User_js_1.User.findById(user._id).select('-password').populate('branchId', 'name branchCode city');
        res.status(200).json({ success: true, message: 'Store admin updated successfully.', storeAdmin: sanitized });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Error updating store admin' });
    }
};
exports.updateStoreAdmin = updateStoreAdmin;
const deleteStoreAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await User_js_1.User.findByIdAndDelete(id);
        if (!deleted) {
            res.status(404).json({ success: false, message: 'Store admin account not found' });
            return;
        }
        res.status(200).json({ success: true, message: 'Store admin unassigned and removed.' });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error removing store admin' });
    }
};
exports.deleteStoreAdmin = deleteStoreAdmin;
