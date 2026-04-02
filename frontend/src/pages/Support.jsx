import { MdEmail, MdPhone, MdQuestionAnswer, MdLightbulb } from "react-icons/md";

export default function Support() {

    const faqs = [
        {
            question: "How do I add a new product to inventory?",
            answer: "Navigate to the Inventory page and click the 'Add Product' button. Fill in the product details including name, category, quantity, and pricing information.",
        },
        {
            question: "Can I export my inventory data?",
            answer: "Yes, you can export your inventory data from the Inventory page. Click on the export button and choose your preferred format (CSV, Excel, or PDF).",
        },
        {
            question: "How do I manage supplier information?",
            answer: "Go to the Suppliers page where you can add, edit, or remove supplier details. You can also track purchase history and contact information for each supplier.",
        },
        {
            question: "What happens when stock levels are low?",
            answer: "The system will automatically alert you when inventory falls below the threshold you set in Settings. You can configure email and browser notifications.",
        },
        {
            question: "How do I create an invoice?",
            answer: "Visit the Billing page, select products from your inventory, add customer details, and the system will generate an invoice with tax and discount calculations.",
        },
        {
            question: "Is my data secure?",
            answer: "Yes, all data is encrypted and stored securely. We follow industry-standard security practices to protect your business information.",
        },
    ];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-gray-800 text-3xl font-bold">Support Center</h1>
                <p className="text-gray-600 text-sm mt-1">
                    Learn how to use Precision Ledger and get help when needed.
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Contact Information Cards */}
                <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-xl p-5 shadow-sm">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white">
                                <MdEmail size={20} />
                            </div>
                            <div>
                                <h3 className="font-semibold text-gray-800">Email Support</h3>
                                <p className="text-xs text-gray-600">Response within 24 hours</p>
                            </div>
                        </div>
                        <a href="mailto:support@precisionledger.com" className="text-blue-700 font-medium text-sm hover:underline">
                            support@precisionledger.com
                        </a>
                    </div>

                    <div className="bg-gradient-to-br from-green-50 to-green-100 border border-green-200 rounded-xl p-5 shadow-sm">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center text-white">
                                <MdPhone size={20} />
                            </div>
                            <div>
                                <h3 className="font-semibold text-gray-800">Phone Support</h3>
                                <p className="text-xs text-gray-600">Mon-Fri, 9 AM - 6 PM IST</p>
                            </div>
                        </div>
                        <a href="tel:+911234567890" className="text-green-700 font-medium text-sm hover:underline">
                            +91 123-456-7890
                        </a>
                    </div>
                </div>

                {/* How to Use This Application */}
                <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl shadow-sm p-5 space-y-5">
                    <div className="flex items-center gap-2 text-gray-800">
                        <MdLightbulb size={24} className="text-blue-600" />
                        <h2 className="font-semibold text-lg">How to Use This Application</h2>
                    </div>

                    <div className="space-y-4">
                        {/* Getting Started */}
                        <div className="border-l-4 border-blue-500 pl-4 py-2">
                            <h3 className="font-semibold text-gray-800 mb-2">🚀 Getting Started</h3>
                            <ul className="space-y-2 text-sm text-gray-700">
                                <li><strong>Dashboard:</strong> View overview of your business metrics, recent activities, and quick stats.</li>
                                <li><strong>Profile Settings:</strong> Update your account information and upload profile picture in Settings.</li>
                            </ul>
                        </div>

                        {/* Inventory Management */}
                        <div className="border-l-4 border-green-500 pl-4 py-2">
                            <h3 className="font-semibold text-gray-800 mb-2">📦 Inventory Management</h3>
                            <ul className="space-y-2 text-sm text-gray-700">
                                <li><strong>Add Products:</strong> Click "Add Product" button, fill in product details (name, SKU, category, supplier, price, stock level).</li>
                                <li><strong>Manage Categories:</strong> Create and organize product categories for better inventory organization.</li>
                                <li><strong>Track Stock:</strong> Monitor current stock levels, view low stock alerts, and update quantities.</li>
                                <li><strong>Upload Images:</strong> Add product images to help identify items quickly.</li>
                            </ul>
                        </div>

                        {/* Supplier Management */}
                        <div className="border-l-4 border-purple-500 pl-4 py-2">
                            <h3 className="font-semibold text-gray-800 mb-2">🏭 Supplier Management</h3>
                            <ul className="space-y-2 text-sm text-gray-700">
                                <li><strong>Add Suppliers:</strong> Navigate to Suppliers page and add supplier details (name, contact person, email, phone, address).</li>
                                <li><strong>Link to Products:</strong> When adding products, select the supplier from the dropdown to maintain supplier-product relationships.</li>
                                <li><strong>Update Information:</strong> Edit supplier details anytime to keep contact information current.</li>
                            </ul>
                        </div>

                        {/* Customer Management */}
                        <div className="border-l-4 border-orange-500 pl-4 py-2">
                            <h3 className="font-semibold text-gray-800 mb-2">👥 Customer Management</h3>
                            <ul className="space-y-2 text-sm text-gray-700">
                                <li><strong>Add Customers:</strong> Create customer profiles with contact details for billing and invoicing.</li>
                                <li><strong>Upload Profile Pictures:</strong> Add customer profile pictures for easy identification.</li>
                                <li><strong>Track History:</strong> View customer purchase history and billing records.</li>
                            </ul>
                        </div>

                        {/* Settings & Security */}
                        <div className="border-l-4 border-red-500 pl-4 py-2">
                            <h3 className="font-semibold text-gray-800 mb-2">⚙️ Settings & Security</h3>
                            <ul className="space-y-2 text-sm text-gray-700">
                                <li><strong>Change Password:</strong> Regularly update your password in Settings for better security.</li>
                                <li><strong>Profile Picture:</strong> Upload and update your profile picture to personalize your account.</li>
                                <li><strong>Logout:</strong> Always logout when finished to keep your account secure.</li>
                            </ul>
                        </div>

                        {/* Tips & Best Practices */}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
                            <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                                <MdLightbulb className="text-yellow-500" />
                                Tips & Best Practices
                            </h4>
                            <ul className="space-y-1 text-sm text-gray-700 list-disc list-inside">
                                <li>Regularly update stock levels to maintain accurate inventory counts</li>
                                <li>Set up low stock alerts to prevent inventory shortages</li>
                                <li>Keep supplier and customer information up-to-date</li>
                                <li>Upload product images for easy visual identification</li>
                                <li>Use categories to organize your products efficiently</li>
                                <li>Review dashboard analytics regularly to track business performance</li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* FAQ Section */}
                <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 space-y-4">
                    <div className="flex items-center gap-2 text-gray-800">
                        <MdQuestionAnswer size={20} />
                        <h2 className="font-semibold">Frequently Asked Questions</h2>
                    </div>

                    <div className="space-y-3">
                        {faqs.map((faq, index) => (
                            <details
                                key={index}
                                className="group border border-gray-200 rounded-lg p-3 hover:border-blue-300 transition"
                            >
                                <summary className="font-medium text-sm text-gray-800 cursor-pointer list-none flex items-center justify-between">
                                    <span>{faq.question}</span>
                                    <span className="text-blue-600 group-open:rotate-180 transition-transform">▼</span>
                                </summary>
                                <p className="mt-2 text-sm text-gray-600 leading-relaxed">
                                    {faq.answer}
                                </p>
                            </details>
                        ))}
                    </div>
                </div>
            </div>

            {/* Additional Resources */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-5">
                <h3 className="font-semibold text-gray-800 mb-3">Need Immediate Help?</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                        <h4 className="font-medium text-gray-700 mb-1">📚 Documentation</h4>
                        <p className="text-gray-600">
                            Check our comprehensive user guide and video tutorials at{" "}
                            <a href="#" className="text-blue-700 hover:underline">docs.precisionledger.com</a>
                        </p>
                    </div>
                    <div>
                        <h4 className="font-medium text-gray-700 mb-1">💬 Community Forum</h4>
                        <p className="text-gray-600">
                            Connect with other users and share best practices at{" "}
                            <a href="#" className="text-blue-700 hover:underline">community.precisionledger.com</a>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
