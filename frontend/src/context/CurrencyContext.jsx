import { createContext, useContext, useState, useEffect } from "react";

const CurrencyContext = createContext();

// Exchange rates (you can update these or fetch from an API)
const EXCHANGE_RATES = {
    INR: 1,
    USD: 0.012, // 1 INR = 0.012 USD (approx 83 INR = 1 USD)
    EUR: 0.011, // 1 INR = 0.011 EUR (approx 90 INR = 1 EUR)
};

const CURRENCY_SYMBOLS = {
    INR: "₹",
    USD: "$",
    EUR: "€",
};

export function CurrencyProvider({ children }) {
    const [currency, setCurrency] = useState("INR");

    // Load currency preference from localStorage
    useEffect(() => {
        const storedPrefs = localStorage.getItem("pl_preferences");
        if (storedPrefs) {
            try {
                const prefs = JSON.parse(storedPrefs);
                if (prefs.currency) {
                    setCurrency(prefs.currency);
                }
            } catch (error) {
                console.error("Failed to parse preferences:", error);
            }
        }
    }, []);

    // Listen for storage changes (when currency is updated in Settings)
    useEffect(() => {
        const handleStorageChange = () => {
            const storedPrefs = localStorage.getItem("pl_preferences");
            if (storedPrefs) {
                try {
                    const prefs = JSON.parse(storedPrefs);
                    if (prefs.currency && prefs.currency !== currency) {
                        setCurrency(prefs.currency);
                    }
                } catch (error) {
                    console.error("Failed to parse preferences:", error);
                }
            }
        };

        window.addEventListener("storage", handleStorageChange);
        window.addEventListener("currencyChanged", handleStorageChange);

        return () => {
            window.removeEventListener("storage", handleStorageChange);
            window.removeEventListener("currencyChanged", handleStorageChange);
        };
    }, [currency]);

    // Convert amount from INR (base currency) to selected currency
    const convertAmount = (amountInINR) => {
        if (!amountInINR || isNaN(amountInINR)) return 0;
        const rate = EXCHANGE_RATES[currency] || 1;
        return Number((amountInINR * rate).toFixed(2));
    };

    // Format amount with currency symbol
    const formatCurrency = (amountInINR) => {
        const converted = convertAmount(amountInINR);
        const symbol = CURRENCY_SYMBOLS[currency] || "";
        return `${symbol}${converted.toLocaleString()}`;
    };

    // Get currency symbol
    const getCurrencySymbol = () => {
        return CURRENCY_SYMBOLS[currency] || "";
    };

    const value = {
        currency,
        setCurrency,
        convertAmount,
        formatCurrency,
        getCurrencySymbol,
        exchangeRates: EXCHANGE_RATES,
    };

    return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
    const context = useContext(CurrencyContext);
    if (!context) {
        throw new Error("useCurrency must be used within CurrencyProvider");
    }
    return context;
}
