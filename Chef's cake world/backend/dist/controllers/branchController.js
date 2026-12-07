"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateBranchInventory = exports.getBranchInventory = exports.deleteBranch = exports.updateBranch = exports.createBranch = exports.getBranchById = exports.checkPincodeAvailability = exports.getBranches = void 0;
const Branch_js_1 = require("../models/Branch.js");
const BranchInventory_js_1 = require("../models/BranchInventory.js");
const branchLocator_js_1 = require("../services/branchLocator.js");
const getBranches = async (req, res) => {
    try {
        const filter = req.query.includeInactive === 'true' ? {} : { isActive: true };
        const branches = await Branch_js_1.Branch.find(filter).select('-__v').sort({ branchCode: 1 }).lean();
        if (req.query.includeInactive !== 'true') {
            res.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
        }
        else {
            res.set('Cache-Control', 'private, no-store');
        }
        res.status(200).json({ success: true, branches });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error fetching branches' });
    }
};
exports.getBranches = getBranches;
const checkPincodeAvailability = async (req, res) => {
    try {
        const { pincode, coordinates } = req.body;
        if (!pincode || String(pincode).trim().length !== 6) {
            res.status(400).json({ success: false, message: 'Please provide a valid 6-digit Indian PIN code.' });
            return;
        }
        const result = await (0, branchLocator_js_1.resolveBranchByPincode)(String(pincode), coordinates);
        if (!result.isServiceable || !result.selectedBranch) {
            res.status(200).json({
                success: true,
                isServiceable: false,
                message: `Currently we do not deliver directly to PIN code ${pincode}. However, self-pickup is available from all our branches!`,
                availableBranchesForPickup: await Branch_js_1.Branch.find({ isActive: true }).select('name address city phone openingHours')
            });
            return;
        }
        res.status(200).json({
            success: true,
            isServiceable: true,
            message: `Great news! We deliver to ${pincode} from our ${result.selectedBranch.name}.`,
            branch: {
                id: result.selectedBranch._id,
                name: result.selectedBranch.name,
                address: result.selectedBranch.address,
                phone: result.selectedBranch.phone,
                city: result.selectedBranch.city,
                openingHours: result.selectedBranch.openingHours
            },
            deliveryFee: result.deliveryFee,
            minOrderValue: result.minOrderValue,
            estimatedDeliveryHours: result.estimatedDeliveryHours,
            deliverySlots: result.availableDeliverySlots
        });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error verifying pincode' });
    }
};
exports.checkPincodeAvailability = checkPincodeAvailability;
const getBranchById = async (req, res) => {
    try {
        const { id } = req.params;
        const branch = await Branch_js_1.Branch.findById(id);
        if (!branch) {
            res.status(404).json({ success: false, message: 'Branch not found' });
            return;
        }
        res.status(200).json({ success: true, branch });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error fetching branch' });
    }
};
exports.getBranchById = getBranchById;
const normalizePincodes = (input) => {
    const list = Array.isArray(input)
        ? input.map((v) => String(v))
        : typeof input === 'string'
            ? input.split(/[\s,;]+/)
            : [];
    return Array.from(new Set(list.map((p) => p.replace(/\D/g, '').trim()).filter((p) => p.length === 6)));
};
const createBranch = async (req, res) => {
    try {
        const body = { ...req.body };
        const pins = normalizePincodes(body.serviceablePincodes);
        if (body.pincode && pins.length === 0) {
            const primaryPin = String(body.pincode).replace(/\D/g, '').trim();
            if (primaryPin.length === 6)
                pins.push(primaryPin);
        }
        const payload = {
            ...body,
            branchCode: String(body.branchCode || `CCW-KL-${Date.now().toString().slice(-3)}`).toUpperCase().trim(),
            state: body.state || 'Kerala',
            coordinates: body.coordinates?.lat && body.coordinates?.lng ? body.coordinates : { lat: 8.58, lng: 76.87 },
            serviceablePincodes: pins,
            deliveryZones: Array.isArray(body.deliveryZones) && body.deliveryZones.length > 0
                ? body.deliveryZones
                : pins.map((pin) => ({
                    pincode: pin,
                    deliveryFee: Number(body.defaultDeliveryFee) || 40,
                    estimatedDeliveryHours: Number(body.estimatedDeliveryHours) || 2,
                    minOrderValue: 399
                })),
            isActive: body.isActive !== undefined ? Boolean(body.isActive) : true
        };
        const branch = await Branch_js_1.Branch.create(payload);
        res.status(201).json({ success: true, message: 'Branch created successfully', branch });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Error creating branch' });
    }
};
exports.createBranch = createBranch;
const updateBranch = async (req, res) => {
    try {
        const { id } = req.params;
        const body = { ...req.body };
        if (body.serviceablePincodes !== undefined) {
            const pins = normalizePincodes(body.serviceablePincodes);
            body.serviceablePincodes = pins;
            if (!Array.isArray(body.deliveryZones) || body.deliveryZones.length === 0) {
                body.deliveryZones = pins.map((pin) => ({
                    pincode: pin,
                    deliveryFee: Number(body.defaultDeliveryFee) || 40,
                    estimatedDeliveryHours: Number(body.estimatedDeliveryHours) || 2,
                    minOrderValue: 399
                }));
            }
        }
        const branch = await Branch_js_1.Branch.findByIdAndUpdate(id, body, { new: true, runValidators: true });
        if (!branch) {
            res.status(404).json({ success: false, message: 'Branch not found' });
            return;
        }
        res.status(200).json({ success: true, message: 'Branch updated successfully', branch });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Error updating branch' });
    }
};
exports.updateBranch = updateBranch;
const deleteBranch = async (req, res) => {
    try {
        const { id } = req.params;
        const branch = await Branch_js_1.Branch.findByIdAndDelete(id);
        if (!branch) {
            res.status(404).json({ success: false, message: 'Branch not found' });
            return;
        }
        res.status(200).json({ success: true, message: 'Branch deleted successfully' });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error deleting branch' });
    }
};
exports.deleteBranch = deleteBranch;
const findBranchByParam = async (branchKey) => {
    if (branchKey.match(/^[0-9a-fA-F]{24}$/)) {
        const byId = await Branch_js_1.Branch.findById(branchKey);
        if (byId)
            return byId;
    }
    return Branch_js_1.Branch.findOne({ branchCode: String(branchKey).toUpperCase().trim() });
};
const getBranchInventory = async (req, res) => {
    try {
        const branch = await findBranchByParam(req.params.branchCode);
        if (!branch) {
            res.status(404).json({ success: false, message: 'Branch not found' });
            return;
        }
        const inventory = await BranchInventory_js_1.BranchInventory.find({ branchId: branch._id }).sort({ productKey: 1 });
        res.status(200).json({ success: true, branchCode: branch.branchCode, inventory });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error fetching branch inventory' });
    }
};
exports.getBranchInventory = getBranchInventory;
const updateBranchInventory = async (req, res) => {
    try {
        const branch = await findBranchByParam(req.params.branchCode);
        if (!branch) {
            res.status(404).json({ success: false, message: 'Branch not found' });
            return;
        }
        const items = Array.isArray(req.body.items) ? req.body.items : [req.body];
        const updatedRecords = [];
        for (const item of items) {
            const productKey = String(item.productKey || item.productSlug || item.productId || '').trim();
            if (!productKey)
                continue;
            const stockCount = Math.max(0, Number(item.stockCount ?? 25));
            const isAvailable = item.isAvailable !== undefined ? Boolean(item.isAvailable) && stockCount > 0 : stockCount > 0;
            const dailyCapacity = Math.max(stockCount, Number(item.dailyCapacity ?? 50));
            const branchPrice = item.branchPrice !== undefined && item.branchPrice !== null && item.branchPrice !== ''
                ? Number(item.branchPrice)
                : null;
            const productId = item.productId && String(item.productId).match(/^[0-9a-fA-F]{24}$/) ? item.productId : null;
            const doc = await BranchInventory_js_1.BranchInventory.findOneAndUpdate({ branchId: branch._id, productKey }, {
                branchId: branch._id,
                branchCode: branch.branchCode,
                productKey,
                productId,
                isAvailable,
                stockCount,
                dailyCapacity,
                branchPrice,
                lastUpdated: new Date()
            }, { upsert: true, new: true, setDefaultsOnInsert: true });
            updatedRecords.push(doc);
        }
        res.status(200).json({
            success: true,
            message: 'Store inventory updated successfully',
            inventory: updatedRecords
        });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Error updating store inventory' });
    }
};
exports.updateBranchInventory = updateBranchInventory;
