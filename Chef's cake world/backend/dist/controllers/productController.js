"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createProductReview = exports.getProductReviews = exports.deleteProduct = exports.updateProduct = exports.createProduct = exports.getProductBySlug = exports.getProducts = void 0;
const Product_js_1 = require("../models/Product.js");
const Category_js_1 = require("../models/Category.js");
const Review_js_1 = require("../models/Review.js");
const resolveActiveProduct = async (slugOrId) => {
    let product = await Product_js_1.Product.findOne({ slug: slugOrId, isActive: true });
    if (!product && slugOrId.match(/^[0-9a-fA-F]{24}$/)) {
        product = await Product_js_1.Product.findOne({ _id: slugOrId, isActive: true });
    }
    return product;
};
const getProducts = async (req, res) => {
    try {
        const { category, search, minPrice, maxPrice, eggless, weight, flavour, sort, isBestSeller, isFeatured, branchCode, includeInactive, page = 1, limit = 50 } = req.query;
        const filter = {};
        if (includeInactive !== 'true') {
            filter.isActive = true;
        }
        if (branchCode) {
            filter.$and = filter.$and || [];
            filter.$and.push({
                $or: [
                    { availableBranches: { $exists: false } },
                    { availableBranches: { $size: 0 } },
                    { availableBranches: String(branchCode).toUpperCase() }
                ]
            });
        }
        if (category) {
            const catDoc = await Category_js_1.Category.findOne({ slug: category }).select('_id').lean();
            if (catDoc) {
                filter.category = catDoc._id;
            }
        }
        if (search) {
            filter.$or = [
                { name: { $regex: String(search), $options: 'i' } },
                { description: { $regex: String(search), $options: 'i' } }
            ];
        }
        if (minPrice || maxPrice) {
            filter.basePrice = {};
            if (minPrice)
                filter.basePrice.$gte = Number(minPrice);
            if (maxPrice)
                filter.basePrice.$lte = Number(maxPrice);
        }
        if (eggless === 'true') {
            filter.egglessAvailable = true;
        }
        if (weight) {
            filter.availableWeights = String(weight);
        }
        if (flavour) {
            filter.availableFlavours = { $regex: String(flavour), $options: 'i' };
        }
        if (isBestSeller === 'true') {
            filter.isBestSeller = true;
        }
        if (isFeatured === 'true') {
            filter.isFeatured = true;
        }
        let sortOptions = { createdAt: -1 }; // default newest
        if (sort === 'price-asc')
            sortOptions = { basePrice: 1 };
        else if (sort === 'price-desc')
            sortOptions = { basePrice: -1 };
        else if (sort === 'popularity')
            sortOptions = { averageRating: -1, reviewCount: -1 };
        else if (sort === 'newest')
            sortOptions = { createdAt: -1 };
        const pageNum = Math.max(1, Number(page));
        const limitNum = Math.max(1, Math.min(200, Number(limit)));
        const skip = (pageNum - 1) * limitNum;
        const [products, totalCount] = await Promise.all([
            Product_js_1.Product.find(filter)
                .select('-__v')
                .populate('category', 'name slug')
                .sort(sortOptions)
                .skip(skip)
                .limit(limitNum)
                .lean(),
            Product_js_1.Product.countDocuments(filter)
        ]);
        if (includeInactive !== 'true') {
            res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
        }
        else {
            res.set('Cache-Control', 'private, no-store');
        }
        res.status(200).json({
            success: true,
            products,
            pagination: {
                total: totalCount,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.ceil(totalCount / limitNum)
            }
        });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error fetching products' });
    }
};
exports.getProducts = getProducts;
const getProductBySlug = async (req, res) => {
    try {
        const { slug } = req.params;
        let product = await Product_js_1.Product.findOne({ slug, isActive: true }).select('-__v').populate('category', 'name slug').lean();
        if (!product && slug.match(/^[0-9a-fA-F]{24}$/)) {
            product = await Product_js_1.Product.findOne({ _id: slug, isActive: true }).select('-__v').populate('category', 'name slug').lean();
        }
        if (!product) {
            res.status(404).json({ success: false, message: 'Product not found.' });
            return;
        }
        // Related products in the same category
        const relatedProducts = await Product_js_1.Product.find({
            category: product.category,
            _id: { $ne: product._id },
            isActive: true
        })
            .select('name slug basePrice images availableWeights averageRating reviewCount egglessAvailable itemType')
            .limit(4)
            .lean();
        res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
        res.status(200).json({
            success: true,
            product,
            relatedProducts
        });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error fetching product' });
    }
};
exports.getProductBySlug = getProductBySlug;
const createProduct = async (req, res) => {
    try {
        const body = { ...req.body };
        if (!body.slug && body.name) {
            const baseSlug = String(body.name)
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '');
            body.slug = `${baseSlug}-${Date.now().toString(36)}`;
        }
        // Resolve category slug or fallback to first active category when omitted
        if (!body.category || !String(body.category).match(/^[0-9a-fA-F]{24}$/)) {
            const categorySlug = typeof body.category === 'string' ? body.category : body.categorySlug;
            let catDoc = categorySlug ? await Category_js_1.Category.findOne({ slug: categorySlug }) : null;
            if (!catDoc) {
                catDoc = await Category_js_1.Category.findOne({ isActive: true });
            }
            if (!catDoc) {
                catDoc = await Category_js_1.Category.create({
                    name: 'Celebration Cakes',
                    slug: 'celebration-cakes',
                    description: 'Freshly baked celebration cakes.',
                    isActive: true
                });
            }
            body.category = catDoc._id;
        }
        const product = await Product_js_1.Product.create(body);
        await product.populate('category', 'name slug');
        res.status(201).json({ success: true, message: 'Product created successfully', product });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Error creating product' });
    }
};
exports.createProduct = createProduct;
const updateProduct = async (req, res) => {
    try {
        const { id } = req.params;
        const body = { ...req.body };
        if (body.category && !String(body.category).match(/^[0-9a-fA-F]{24}$/)) {
            const catSlug = typeof body.category === 'string' ? body.category : body.category?.slug;
            const catDoc = catSlug ? await Category_js_1.Category.findOne({ slug: catSlug }) : null;
            if (catDoc) {
                body.category = catDoc._id;
            }
            else {
                delete body.category;
            }
        }
        const product = await Product_js_1.Product.findByIdAndUpdate(id, body, { new: true, runValidators: true }).populate('category', 'name slug');
        if (!product) {
            res.status(404).json({ success: false, message: 'Product not found' });
            return;
        }
        res.status(200).json({ success: true, message: 'Product updated successfully', product });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Error updating product' });
    }
};
exports.updateProduct = updateProduct;
const deleteProduct = async (req, res) => {
    try {
        const { id } = req.params;
        const product = req.query.hard === 'true'
            ? await Product_js_1.Product.findByIdAndDelete(id)
            : await Product_js_1.Product.findByIdAndUpdate(id, { isActive: false }, { new: true });
        if (!product) {
            res.status(404).json({ success: false, message: 'Product not found' });
            return;
        }
        res.status(200).json({ success: true, message: 'Product deleted successfully' });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error deleting product' });
    }
};
exports.deleteProduct = deleteProduct;
const getProductReviews = async (req, res) => {
    try {
        const product = await resolveActiveProduct(req.params.slug);
        if (!product) {
            res.status(200).json({ success: true, reviews: [] });
            return;
        }
        const reviews = await Review_js_1.Review.find({ productId: product._id, isApproved: true })
            .sort({ createdAt: -1 })
            .limit(30)
            .lean();
        res.status(200).json({ success: true, reviews });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || 'Error fetching product reviews' });
    }
};
exports.getProductReviews = getProductReviews;
const createProductReview = async (req, res) => {
    try {
        const product = await resolveActiveProduct(req.params.slug);
        if (!product) {
            res.status(404).json({ success: false, message: 'Product not found.' });
            return;
        }
        const rating = Number(req.body.rating);
        const title = String(req.body.title || '').trim();
        const comment = String(req.body.comment || '').trim();
        const location = String(req.body.location || '').trim();
        const userName = String(req.body.userName || req.user?.name || '').trim();
        if (!userName || !title || !comment || Number.isNaN(rating) || rating < 1 || rating > 5) {
            res.status(400).json({
                success: false,
                message: 'Please provide your name, a star rating (1 to 5), title, and review message.'
            });
            return;
        }
        const review = await Review_js_1.Review.create({
            productId: product._id,
            userId: req.user?._id || null,
            userName,
            rating: Math.round(rating),
            title,
            comment,
            location,
            isApproved: true
        });
        const stats = await Review_js_1.Review.aggregate([
            { $match: { productId: product._id, isApproved: true } },
            { $group: { _id: '$productId', avg: { $avg: '$rating' }, count: { $sum: 1 } } }
        ]);
        if (stats.length > 0) {
            product.averageRating = Number(stats[0].avg.toFixed(2));
            product.reviewCount = Math.max(product.reviewCount || 0, stats[0].count);
            await product.save();
        }
        res.status(201).json({ success: true, review });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || 'Error saving review' });
    }
};
exports.createProductReview = createProductReview;
