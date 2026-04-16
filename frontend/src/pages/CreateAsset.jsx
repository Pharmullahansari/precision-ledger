import { useState, useEffect } from 'react';
import { FaCamera, FaInfoCircle } from 'react-icons/fa';
import { categoriesAPI, suppliersAPI, productsAPI } from '../api';
import { useNavigate, useParams } from 'react-router-dom';
import { useCurrency } from '../context/CurrencyContext';
import { useAuth } from '../context/useAuth';

export default function CreateAsset() {
  const navigate = useNavigate();
  const { id } = useParams(); // Get product ID from URL
  const { getCurrencySymbol } = useCurrency();
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDescription, setNewCategoryDescription] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const isEditMode = !!id; // Check if we're in edit mode

  const [formData, setFormData] = useState({
    product_name: '',
    category_id: '',
    supplier_id: '',
    unit_price: '0.00',
    initial_stock_level: '0',
    description: '',
    productImage: null
  });

  const [existingProduct, setExistingProduct] = useState(null); // Store existing product data

  const [dragActive, setDragActive] = useState(false);

  // Fetch categories and suppliers on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [categoriesRes, suppliersRes] = await Promise.all([
          categoriesAPI.getAll(),
          suppliersAPI.getAll()
        ]);
        setCategories(categoriesRes.data);
        setSuppliers(suppliersRes.data);
      } catch (err) {
        console.error('Error fetching data:', err);
        setError('Failed to load categories and suppliers');
      }
    };
    fetchData();
  }, []);

  // Fetch product data if in edit mode
  useEffect(() => {
    if (isEditMode) {
      const fetchProduct = async () => {
        try {
          const response = await productsAPI.getById(id);
          const product = response.data;

          if (product) {
            setExistingProduct(product); // Store for reference
            setFormData({
              product_name: product.product_name || '',
              category_id: product.category_id || '',
              supplier_id: product.supplier_id || '',
              unit_price: product.unit_price || '0.00',
              initial_stock_level: product.current_stock_level || '0',
              description: product.description || '',
              productImage: null // Keep null, show existing image separately
            });
          }
        } catch (err) {
          console.error('Error fetching product:', err);
          setError('Failed to load product data');
        }
      };
      fetchProduct();
    }
  }, [id, isEditMode]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = (file) => {
    setFormData(prev => ({
      ...prev,
      productImage: file
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    // Create FormData for file upload
    const data = new FormData();
    data.append('product_name', formData.product_name);
    data.append('category_id', formData.category_id);
    data.append('supplier_id', formData.supplier_id);
    data.append('unit_price', formData.unit_price);

    // For edit mode, use current_stock_level, for create use initial_stock_level
    if (isEditMode) {
      data.append('current_stock_level', formData.initial_stock_level);
    } else {
      data.append('initial_stock_level', formData.initial_stock_level);
    }

    data.append('description', formData.description);

    if (formData.productImage) {
      data.append('productImage', formData.productImage);
    }

    const apiCall = isEditMode
      ? productsAPI.update(id, data)
      : productsAPI.create(data);

    apiCall
      .then((response) => {
        console.log(`Product ${isEditMode ? 'updated' : 'created'} successfully:`, response.data);
        setSuccess(`Product ${isEditMode ? 'updated' : 'created'} successfully! ✅`);
        setTimeout(() => {
          navigate('/inventory');
        }, 1500);
      })
      .catch((err) => {
        console.error(`Error ${isEditMode ? 'updating' : 'creating'} product:`, err);
        setError(err.response?.data?.message || `Failed to ${isEditMode ? 'update' : 'create'} product ❌`);
        setLoading(false);
      });
  };

  const handleCancel = () => {
    navigate('/inventory');
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      setError('Category name is required');
      return;
    }

    setCreatingCategory(true);
    setError('');

    try {
      const response = await categoriesAPI.create({
        name: newCategoryName.trim(),
        description: newCategoryDescription.trim() || null,
      });

      const createdCategory = response.data;
      setCategories((prev) => [createdCategory, ...prev]);
      setFormData((prev) => ({
        ...prev,
        category_id: String(createdCategory.id),
      }));

      setShowCategoryModal(false);
      setNewCategoryName('');
      setNewCategoryDescription('');
      setSuccess('Category added successfully ✅');
    } catch (err) {
      console.error('Error creating category:', err);
      setError(err.response?.data?.message || 'Failed to create category ❌');
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleDeleteCategory = async () => {
    const idToDelete = formData.category_id;
    if (!idToDelete) {
      setError('Select a category to delete');
      return;
    }

    const confirmDel = window.confirm('Delete selected category? This will not remove products but will unassign this category from future selections.');
    if (!confirmDel) return;

    try {
      await categoriesAPI.delete(idToDelete);
      setCategories((prev) => prev.filter((c) => String(c.id) !== String(idToDelete)));
      setFormData((prev) => ({ ...prev, category_id: '' }));
      setSuccess('Category deleted successfully ✅');
    } catch (err) {
      console.error('Error deleting category:', err);
      setError(err.response?.data?.message || 'Failed to delete category ❌');
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center text-sm text-gray-600 space-x-2 mb-2">
        <span className="uppercase tracking-wider">Inventory</span>
        <span>&gt;</span>
        <span className="text-blue-600 uppercase tracking-wider">
          {isEditMode ? 'Edit Product' : 'New Product Entry'}
        </span>
      </div>

      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          {isEditMode ? 'Edit Asset' : 'Create New Asset'}
        </h1>
        <p className="text-gray-600">
          {isEditMode
            ? 'Update technical specifications and stock parameters for this asset.'
            : 'Input technical specifications and stock parameters for the architectural inventory system.'
          }
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Error/Success Messages */}
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
            {success}
          </div>
        )}

        <div className="max-w-4xl">
          {/* Form Fields */}
          <div className="space-y-6">
            {/* Product Name */}
            <div>
              <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-2">
                Product Name
              </label>
              <input
                type="text"
                name="product_name"
                value={formData.product_name}
                onChange={handleInputChange}
                placeholder="e.g. Premium Tempered Glass Pane"
                className="w-full px-4 py-3 bg-gray-100 border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                required
              />
            </div>

            {/* Category Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider">
                    Asset Category
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setShowCategoryModal(true);
                      }}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                    >
                      + Add Category
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteCategory}
                      disabled={!formData.category_id}
                      className="text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50"
                      title="Delete selected category"
                      >
                        Delete Category
                      </button>
                    </div>
                </div>
                <select
                  name="category_id"
                  value={formData.category_id}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 bg-gray-100 border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 appearance-none cursor-pointer"
                  required
                >
                  <option value="">Select Category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Supplier and Price Row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-2">
                  Primary Supplier
                </label>
                <select
                  name="supplier_id"
                  value={formData.supplier_id}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 bg-gray-100 border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 appearance-none cursor-pointer"
                  required
                >
                  <option value="">Select Supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-2">
                  Unit Price
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">{getCurrencySymbol()}</span>
                  <input
                    type="text"
                    name="unit_price"
                    value={formData.unit_price}
                    onChange={handleInputChange}
                    className="w-full pl-8 pr-4 py-3 bg-gray-100 border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Initial Stock Level */}
            <div>
              <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-2">
                Initial Stock Level
              </label>
              <input
                type="number"
                name="initial_stock_level"
                value={formData.initial_stock_level}
                onChange={handleInputChange}
                min="0"
                className="w-full px-4 py-3 bg-gray-100 border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                required
              />
            </div>
          </div>
        </div>

        {/* Action Bar */}
        <div className="mt-8 flex items-center justify-between bg-white border border-gray-200 rounded-lg px-6 py-4">
          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <FaInfoCircle className="w-4 h-4 text-blue-500" />
            <span>Draft entry saved 2m ago</span>
          </div>
          <div className="flex space-x-3">
            <button
              type="button"
              onClick={handleCancel}
              className="px-6 py-2.5 text-gray-700 hover:bg-gray-100 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span>{loading ? 'Saving...' : (isEditMode ? 'Update Product' : 'Save Product')}</span>
            </button>
          </div>
        </div>
      </form>

      {showCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-gray-900 mb-1">Add Category</h3>
            <p className="text-sm text-gray-600 mb-4">Create a new category for this asset.</p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-2">
                  Category Name
                </label>
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g. Electrical"
                  className="w-full px-4 py-3 bg-gray-100 border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-2">
                  Description (Optional)
                </label>
                <textarea
                  value={newCategoryDescription}
                  onChange={(e) => setNewCategoryDescription(e.target.value)}
                  rows={3}
                  placeholder="Short category description"
                  className="w-full px-4 py-3 bg-gray-100 border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 resize-none"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowCategoryModal(false);
                  setNewCategoryName('');
                  setNewCategoryDescription('');
                }}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
                disabled={creatingCategory}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateCategory}
                className="px-4 py-2 rounded-lg bg-blue-600 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                disabled={creatingCategory}
              >
                {creatingCategory ? 'Adding...' : 'Add Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
