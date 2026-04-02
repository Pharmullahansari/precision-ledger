import { useState, useEffect } from "react";
import { MdWarning, MdTrendingUp, MdInventory2 } from "react-icons/md";
import { analyticsAPI, productsAPI } from "../api";
import { useCurrency } from "../context/CurrencyContext";
import { PieChart } from '@mui/x-charts/PieChart';
import { useDrawingArea } from '@mui/x-charts/hooks';
import { styled } from '@mui/material/styles';

const StyledText = styled('text')(({ theme }) => ({
  fill: theme.palette.text.primary,
  textAnchor: 'middle',
  dominantBaseline: 'central',
  fontSize: 18,
  fontWeight: 'bold',
}));

function PieCenterLabel({ children }) {
  const { width, height, left, top } = useDrawingArea();
  return (
    <>
      <StyledText x={left + width / 2} y={top + height / 2 - 15} style={{ fontSize: 28, fill: '#1F2937', fontWeight: 'bold' }}>
        {children}
      </StyledText>
      <StyledText x={left + width / 2} y={top + height / 2 + 15} style={{ fontSize: 14, fill: '#6B7280', fontWeight: 'normal' }}>
        Total Products
      </StyledText>
    </>
  );
}







export default function Dashboard() {
  const { formatCurrency } = useCurrency();
  const [summary, setSummary] = useState(null);
  const [topSuppliers, setTopSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [recentMovements, setRecentMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError("");
    try {
      const [
        summaryRes,
        suppliersRes,
        categoriesRes,
        lowStockRes,
        movementsRes,
      ] = await Promise.all([
        analyticsAPI.getInventorySummary(),
        analyticsAPI.getTopSuppliers(),
        analyticsAPI.getCategorySummary(),
        productsAPI.getLowStock(),
        analyticsAPI.getRecentMovements(),
      ]);

      setSummary(summaryRes.data);
      setTopSuppliers(suppliersRes.data || []);
      setCategories(categoriesRes.data || []);
      setLowStock(lowStockRes.data || []);
      setRecentMovements(movementsRes.data || []);
    } catch (err) {
      console.error("Error fetching dashboard data:", err);
      setError("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const COLORS = [
    "#3b82f6", // Blue
    "#ef4444", // Red
    "#f59e0b", // Amber
    "#10b981", // Green
    "#8b5cf6", // Purple
    "#ec4899", // Pink
    "#06b6d4", // Cyan
    "#f97316", // Orange
    "#84cc16", // Lime
    "#6366f1", // Indigo
    "#14b8a6", // Teal
    "#f43f5e", // Rose
    "#a855f7", // Violet
    "#22d3ee", // Sky
    "#eab308", // Yellow
  ];
  const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const totalProducts = toNumber(summary?.total_products);
  const inventoryValue = toNumber(summary?.inventory_value);
  const lowStockCount = toNumber(summary?.low_stock);
  const outOfStockCount = toNumber(summary?.out_of_stock);

  // Transform categories data for MUI PieChart (only include categories with products)
  const pieChartData = categories
    .filter(category => category.product_count > 0) // Only show categories with products
    .map((category, index) => ({
      id: index,
      value: Number(category.product_count), // Convert to number
      label: category.name,
      color: COLORS[index % COLORS.length]
    }));

  // Calculate total for center label (sum as numbers)
  const totalCategoryProducts = pieChartData.reduce((sum, cat) => sum + Number(cat.value), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2">
        <p className="text-gray-500 text-sm">Welcome back,</p>
        <div className="flex items-center justify-between">
          <h1 className="text-gray-800 text-3xl font-bold">Dashboard</h1>
          <p className="text-gray-600 text-sm bg-white rounded-lg px-4 py-2 border border-gray-200">
            📅 {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-start justify-between mb-4">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <MdInventory2 className="text-blue-600 text-lg" />
            </div>
            <span className="text-green-600 text-xs font-semibold bg-green-100 px-2 py-1 rounded-full">
              Active
            </span>
          </div>
          <p className="text-gray-500 text-xs font-semibold uppercase mb-1">
            Total Products
          </p>
          <p className="text-gray-800 text-2xl font-bold">
            {totalProducts}
          </p>
        </div>

        <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-start justify-between mb-4">
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <MdTrendingUp className="text-green-600 text-lg" />
            </div>
            <span className="text-green-600 text-xs font-semibold bg-green-100 px-2 py-1 rounded-full">
              +5.2%
            </span>
          </div>
          <p className="text-gray-500 text-xs font-semibold uppercase mb-1">
            Inventory Value
          </p>
          <p className="text-gray-800 text-2xl font-bold">
            {formatCurrency(inventoryValue)}
          </p>
        </div>

        <div className="bg-orange-50 rounded-lg p-5 border border-orange-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-start justify-between mb-4">
            <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center">
              <MdWarning className="text-orange-600 text-lg" />
            </div>
            <span className="text-orange-600 text-xs font-semibold bg-orange-100 px-2 py-1 rounded-full">
              Review
            </span>
          </div>
          <p className="text-orange-700 text-xs font-semibold uppercase mb-1">
            Low Stock Items
          </p>
          <p className="text-orange-800 text-2xl font-bold">
            {lowStockCount}
          </p>
        </div>

        <div className="bg-red-50 rounded-lg p-5 border border-red-200 shadow-sm hover:shadow-md transition">
          <div className="flex items-start justify-between mb-4">
            <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
              ⛔
            </div>
            <span className="text-red-600 text-xs font-semibold bg-red-100 px-2 py-1 rounded-full">
              Action
            </span>
          </div>
          <p className="text-red-700 text-xs font-semibold uppercase mb-1">
            Out of Stock
          </p>
          <p className="text-red-800 text-2xl font-bold">
            {outOfStockCount}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Distribution */}
        <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
          <h2 className="text-gray-800 font-bold text-lg mb-4 flex items-center gap-2">
            <span className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
              📊
            </span>
            Products by Category
          </h2>
          {pieChartData.length > 0 ? (
            <div className="space-y-4">
              {/* MUI Pie Chart */}
              <div className="flex justify-center">
                <PieChart
                  series={[{
                    data: pieChartData,
                    innerRadius: 80,
                  }]}
                  width={300}
                  height={300}
                  slotProps={{
                    legend: { hidden: true }
                  }}
                >
                  <PieCenterLabel>{totalCategoryProducts}</PieCenterLabel>
                </PieChart>
              </div>

              {/* Category Legend with Stats */}
              <div className="border-t border-gray-200 pt-4">
                <div className="space-y-2">
                  {categories.map((category, index) => {
                    const percentage = totalProducts > 0
                      ? ((category.product_count / totalProducts) * 100).toFixed(1)
                      : 0;
                    return (
                      <div key={category.name} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{ backgroundColor: COLORS[index % COLORS.length] }}
                          />
                          <span className="text-sm text-gray-700">{category.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-gray-800">
                            {category.product_count}
                          </span>
                          <span className="text-xs text-gray-500 min-w-[45px] text-right">
                            ({percentage}%)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                <span className="text-2xl">📊</span>
              </div>
              <p className="text-gray-500 text-sm">No category data available</p>
              <p className="text-gray-400 text-xs mt-1">Add products with categories to see distribution</p>
            </div>
          )}
        </div>

        {/* Top Suppliers */}
        <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
          <h2 className="text-gray-800 font-bold text-lg mb-4">Top Suppliers</h2>
          {topSuppliers.length > 0 ? (
            <div className="space-y-3">
              {topSuppliers.slice(0, 5).map((supplier, idx) => (
                <div key={supplier.id} className="flex items-center justify-between pb-3 border-b border-gray-200 last:border-0">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold">
                      #{idx + 1}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {supplier.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {supplier.product_count} products
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      {formatCurrency(toNumber(supplier.inventory_value))}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No supplier data available</p>
          )}
        </div>
      </div>

      {/* Low Stock Alert */}
      {lowStock.length > 0 && (
        <div className="bg-orange-50 rounded-lg p-6 border border-orange-200">
          <div className="flex items-center gap-2 mb-4">
            <MdWarning className="text-orange-600 text-lg" />
            <h2 className="text-orange-900 font-bold text-lg">
              Low Stock Alert ({lowStock.length} items)
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {lowStock.slice(0, 6).map((product) => (
              <div
                key={product.id}
                className="bg-white rounded-lg p-4 border border-orange-200"
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-medium text-gray-900 text-sm">
                      {product.product_name}
                    </p>
                    <p className="text-xs text-gray-500">{product.sku_reference}</p>
                  </div>
                  <span className="text-orange-600 font-bold">
                    {product.current_stock_level}
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-orange-500"
                    style={{
                      width: `${Math.min((product.current_stock_level / 50) * 100, 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Movements */}
      <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
        <h2 className="text-gray-800 font-bold text-lg mb-4">Recent Stock Movements</h2>
        {recentMovements.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">
                    Product
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">
                    Type
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">
                    Quantity
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">
                    Stock Before
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">
                    Stock After
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">
                    Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {recentMovements.slice(0, 10).map((movement) => (
                  <tr key={movement.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {movement.product_name}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-1 rounded text-xs font-medium ${movement.movement_type === "in"
                          ? "bg-green-100 text-green-700"
                          : movement.movement_type === "out"
                            ? "bg-red-100 text-red-700"
                            : "bg-blue-100 text-blue-700"
                          }`}
                      >
                        {movement.movement_type.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {movement.quantity}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {movement.previous_stock}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {movement.new_stock}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {new Date(movement.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-gray-500 text-center py-8">No recent movements</p>
        )}
      </div>
    </div>
  );
}
