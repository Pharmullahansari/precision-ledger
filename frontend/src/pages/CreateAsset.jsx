import { useState, useEffect } from 'react';
import { FaCamera, FaInfoCircle } from 'react-icons/fa';
import { categoriesAPI, suppliersAPI, productsAPI } from '../api';
import { useNavigate } from 'react-router-dom';
import { useCurrency } from '../context/CurrencyContext';

export default function CreateAsset() {
  const navigate = useNavigate();
  const { getCurrencySymbol } = useCurrency();
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    product_name: '',
    sku_reference: '',
    category_id: '',
    supplier_id: '',
    unit_price: '0.00',
    initial_stock_level: '0',
    description: '',
    productImage: null
  });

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
    data.append('sku_reference', formData.sku_reference);
    data.append('category_id', formData.category_id);
    data.append('supplier_id', formData.supplier_id);
    data.append('unit_price', formData.unit_price);
    data.append('initial_stock_level', formData.initial_stock_level);
    data.append('description', formData.description);

    if (formData.productImage) {
      data.append('productImage', formData.productImage);
    }

    productsAPI.create(data)
      .then((response) => {
        console.log('Product created successfully:', response.data);
        setSuccess('Product created successfully! ✅');
        setTimeout(() => {
          navigate('/inventory');
        }, 1500);
      })
      .catch((err) => {
        console.error('Error creating product:', err);
        setError(err.response?.data?.message || 'Failed to create product ❌');
        setLoading(false);
      });
  };

  const handleCancel = () => {
    navigate('/inventory');
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center text-sm text-gray-600 space-x-2 mb-2">
        <span className="uppercase tracking-wider">Inventory</span>
        <span>&gt;</span>
        <span className="text-blue-600 uppercase tracking-wider">New Product Entry</span>
      </div>

      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Create New Asset</h1>
        <p className="text-gray-600">
          Input technical specifications and stock parameters for the architectural inventory system.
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Form Fields */}
          <div className="lg:col-span-2 space-y-6">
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

            {/* SKU and Category Row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-2">
                  SKU Reference
                </label>
                <input
                  type="text"
                  name="sku_reference"
                  value={formData.sku_reference}
                  onChange={handleInputChange}
                  placeholder="GLS-404-TMP"
                  className="w-full px-4 py-3 bg-gray-100 border-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-2">
                  Asset Category
                </label>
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
                  Unit Price (USD)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">$</span>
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

          {/* Right Column - Product Visual */}
          <div className="space-y-6">
            {/* Upload Area */}
            <div>
              <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-2">
                Product Visual
              </label>
              <div
                className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${dragActive
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-300 bg-gray-50'
                  }`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileInput}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="flex flex-col items-center justify-center space-y-4">
                  <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                    <FaCamera className="w-8 h-8 text-blue-600" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900 mb-1">Upload Product Image</div>
                    <div className="text-sm text-gray-500">
                      Drag and drop high-resolution asset
                    </div>
                    <div className="text-sm text-gray-500">
                      imagery (JPG, PNG)
                    </div>
                  </div>
                </div>
                {formData.productImage && (
                  <div className="mt-4 text-sm text-gray-600">
                    Selected: {formData.productImage.name}
                  </div>
                )}
              </div>
            </div>

            {/* Technical Note */}
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <div className="text-xs font-medium text-gray-700 uppercase tracking-wider mb-2">
                Technical Note
              </div>
              <p className="text-sm text-gray-600 italic">
                "Ensure SKU follows the ISO-9001 naming convention for architectural tracking."
              </p>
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
              <span>{loading ? 'Saving...' : 'Save Product'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
