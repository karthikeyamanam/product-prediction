document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const fileInput = document.getElementById('csvFileInput');
    const fileNameDisplay = document.getElementById('fileNameDisplay');
    const productSelect = document.getElementById('productSelect');
    const productControlSection = document.getElementById('productControlSection');
    
    const initialState = document.getElementById('initialState');
    const loadingState = document.getElementById('loadingState');
    const noProductState = document.getElementById('noProductState');
    const dashboardContent = document.getElementById('dashboardContent');
    
    // Tab Elements
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');
    
    // Metric Elements
    const totalSalesValue = document.getElementById('totalSalesValue');
    const highestSalesValue = document.getElementById('highestSalesValue');
    const bestMonthValue = document.getElementById('bestMonthValue');
    const bestMonthSales = document.getElementById('bestMonthSales');
    const trendBadge = document.getElementById('trendBadge');
    
    // Prediction Elements
    const recAction = document.getElementById('recAction');
    const recReason = document.getElementById('recReason');
    const recStatusIcon = document.getElementById('recStatusIcon');
    const scoreCircle = document.getElementById('scoreCircle');
    const scoreText = document.getElementById('scoreText');
    const scoreLabel = document.getElementById('scoreLabel');
    const predictionDetails = document.getElementById('predictionDetails');

    // Chart Instances
    let pastSalesChartInstance = null;
    let predictionChartInstance = null;

    // Data State
    let rawData = [];
    let productsList = [];
    let aggregatedData = {}; // { productId: { monthStr: totalUnits } }

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    // --- Chart Defaults ---
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(15, 17, 26, 0.9)';
    Chart.defaults.plugins.tooltip.titleColor = '#fff';
    Chart.defaults.plugins.tooltip.padding = 12;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    Chart.defaults.elements.line.tension = 0.4; // Smooth lines

    // --- Tab Switching Logic ---
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active class from all
            tabBtns.forEach(b => b.classList.remove('active'));
            tabPanes.forEach(p => p.classList.remove('active'));
            
            // Add active class to clicked
            btn.classList.add('active');
            const targetId = btn.getAttribute('data-tab');
            document.getElementById(targetId).classList.add('active');
            
            // Re-render chart if needed (Chart.js needs resize sometimes when unhidden)
            if(targetId === 'prediction' && predictionChartInstance) {
                // Small delay to ensure display: block is applied
                setTimeout(() => predictionChartInstance.resize(), 10);
            }
        });
    });

    // --- File Upload Logic ---
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        fileNameDisplay.textContent = file.name;
        
        // UI Updates
        initialState.classList.add('hidden');
        noProductState.classList.add('hidden');
        dashboardContent.classList.add('hidden');
        loadingState.classList.remove('hidden');
        productControlSection.classList.add('hidden');

        Papa.parse(file, {
            header: true,
            dynamicTyping: true,
            skipEmptyLines: true,
            complete: function(results) {
                processRawData(results.data);
                populateProductDropdown();
                
                // Update UI state
                loadingState.classList.add('hidden');
                noProductState.classList.remove('hidden');
                productControlSection.classList.remove('hidden');
            },
            error: function(err) {
                console.error("Error parsing CSV:", err);
                alert("Error reading CSV file. Please check the format.");
                loadingState.classList.add('hidden');
                initialState.classList.remove('hidden');
            }
        });
    });

    // --- Data Processing ---
    function processRawData(data) {
        rawData = data;
        let productSet = new Set();
        aggregatedData = {};

        data.forEach(row => {
            const product = row.product_id;
            const dateStr = row.date; // Assuming YYYY-MM-DD
            const units = parseInt(row.units_sold) || 0;

            if (!product || !dateStr) return;

            productSet.add(product);

            // Extract month (YYYY-MM format for sorting, or just MM for display)
            const dateObj = new Date(dateStr);
            // Need a structured key for sorting chronologically
            const yearMonthKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;

            if (!aggregatedData[product]) {
                aggregatedData[product] = {};
            }

            if (!aggregatedData[product][yearMonthKey]) {
                aggregatedData[product][yearMonthKey] = 0;
            }

            aggregatedData[product][yearMonthKey] += units;
        });

        productsList = Array.from(productSet).sort();
    }

    function populateProductDropdown() {
        // Clear existing Options except first
        productSelect.innerHTML = '<option value="" disabled selected>Choose a Product...</option>';
        
        productsList.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p;
            opt.textContent = p;
            productSelect.appendChild(opt);
        });
    }

    // --- Product Selection Logic ---
    productSelect.addEventListener('change', (e) => {
        const selectedProduct = e.target.value;
        if (!selectedProduct) return;

        analyzeProduct(selectedProduct);

        noProductState.classList.add('hidden');
        dashboardContent.classList.remove('hidden');
    });

    function analyzeProduct(productId) {
        const prodData = aggregatedData[productId];
        if (!prodData) return;

        // Sort data chronologically by the YYYY-MM key
        const sortedKeys = Object.keys(prodData).sort();
        
        const labels = [];
        const dataPoints = [];
        let totalSales = 0;
        let highestSales = 0;
        let bestMonthKey = "";

        sortedKeys.forEach(key => {
            const val = prodData[key];
            totalSales += val;
            
            if (val > highestSales) {
                highestSales = val;
                bestMonthKey = key;
            }

            // Convert '2024-01' to 'Jan 24' for Chart
            const [year, month] = key.split('-');
            const monthName = monthNames[parseInt(month) - 1];
            labels.push(`${monthName} '${year.slice(2)}`);
            dataPoints.push(val);
        });

        // Update Past Sales Metrics UI
        totalSalesValue.textContent = totalSales.toLocaleString();
        highestSalesValue.textContent = highestSales.toLocaleString();
        
        if (bestMonthKey) {
            const [bYear, bMonth] = bestMonthKey.split('-');
            bestMonthValue.textContent = `${monthNames[parseInt(bMonth) - 1]} ${bYear}`;
            bestMonthSales.textContent = `${highestSales} units`;
        }

        const isGrowing = dataPoints.length > 1 && dataPoints[dataPoints.length - 1] >= dataPoints[dataPoints.length - 2];
        trendBadge.textContent = isGrowing ? "Trending Up ↗" : "Trending Down ↘";
        trendBadge.className = `badge ${isGrowing ? 'positive' : 'negative'}`;

        renderPastSalesChart(labels, dataPoints);
        
        // Run Prediction Logic
        runPrediction(labels, dataPoints, sortedKeys);
    }

    // --- Chart Rendering ---
    function renderPastSalesChart(labels, dataPoints) {
        const ctx = document.getElementById('pastSalesChart').getContext('2d');

        if (pastSalesChartInstance) {
            pastSalesChartInstance.destroy();
        }

        // Gradient Fill
        const gradient = ctx.createLinearGradient(0, 0, 0, 400);
        gradient.addColorStop(0, 'rgba(59, 130, 246, 0.5)'); // Blue
        gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

        pastSalesChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Units Sold',
                    data: dataPoints,
                    borderColor: '#3b82f6',
                    backgroundColor: gradient,
                    borderWidth: 3,
                    pointBackgroundColor: '#fff',
                    pointBorderColor: '#3b82f6',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        border: { display: false }
                    },
                    x: {
                        grid: { display: false },
                        border: { display: false }
                    }
                },
                animation: {
                    duration: 1500,
                    easing: 'easeOutQuart'
                }
            }
        });
    }

    // --- Prediction Logic ---
    function runPrediction(labels, historicalData, rawKeys) {
        if (historicalData.length < 2) {
            // Need at least 2 points for a trend
            updatePredictionUI(50, "neutral", "INCONCLUSIVE", "Not enough historical data to make a reliable prediction.", labels, historicalData, null, null);
            return;
        }

        // Simple Linear Regression over the last few months (max 6)
        const periodsToConsider = Math.min(historicalData.length, 6);
        const recentData = historicalData.slice(-periodsToConsider);
        
        // Calculate Slope (m) and Intercept (b) for y = mx + b
        // x = 0, 1, 2...
        let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
        const n = recentData.length;
        
        for (let i = 0; i < n; i++) {
            sumX += i;
            sumY += recentData[i];
            sumXY += i * recentData[i];
            sumX2 += i * i;
        }

        const devisor = (n * sumX2 - sumX * sumX);
        const slope = devisor === 0 ? 0 : (n * sumXY - sumX * sumY) / devisor;
        const intercept = (sumY - slope * sumX) / n;

        // Predict next month (x = n)
        let predictionValue = (slope * n) + intercept;
        // Ensure non-negative prediction
        predictionValue = Math.max(0, Math.round(predictionValue));

        // Determine next month label
        const lastKey = rawKeys[rawKeys.length - 1];
        let [year, month] = lastKey.split('-');
        year = parseInt(year);
        month = parseInt(month);
        
        month += 1;
        if(month > 12) { month = 1; year += 1; }
        const nextMonthLabel = `${monthNames[month - 1]} '${year.toString().slice(2)} (Proj)`;

        // Calculate Score (0-100) based on recent average volume and trend
        const recentAvg = sumY / n;
        
        let score = 50; // base score
        
        // Factor 1: Trend
        // A steep slope relative to avg sales significantly impacts score
        const slopeImpact = (slope / (recentAvg || 1)) * 50; 
        score += slopeImpact;

        // Bound score
        score = Math.max(0, Math.min(100, Math.round(score)));

        // Determine Recommendation
        let status = 'neutral';
        let action = 'MONITOR';
        let reason = 'Sales are stable but not growing. Maintain current stock levels.';

        if (score >= 70) {
            status = 'good';
            action = 'KEEP IN INVENTORY';
            reason = `Predicted strong demand of ~${predictionValue} units next month based on positive growth trends.`;
        } else if (score < 40) {
            status = 'bad';
            action = 'CLEARANCE / DROP';
            reason = `Declining sales trend detected. Projected only ~${predictionValue} units next month. Consider reducing inventory.`;
        } else {
             reason = `Projected demand is moderate (~${predictionValue} units). Observe performance before large restocks.`;
        }

        updatePredictionUI(score, status, action, reason, labels, historicalData, nextMonthLabel, predictionValue);
    }

    function updatePredictionUI(score, status, action, reason, histLabels, histData, futureLabel, futureDataVal) {
        // Update Action text
        recAction.textContent = action;
        recReason.textContent = reason;
        
        // Update Icons & Colors
        recStatusIcon.className = `status-icon ${status}`;
        if(status === 'good') recStatusIcon.innerHTML = '<i class="fa-solid fa-arrow-trend-up"></i>';
        else if(status === 'bad') recStatusIcon.innerHTML = '<i class="fa-solid fa-arrow-trend-down"></i>';
        else recStatusIcon.innerHTML = '<i class="fa-solid fa-minus"></i>';

        scoreText.textContent = score;

        // Update SVG Progress
        const circumference = 2 * Math.PI * 45; // r=45
        const offset = circumference - (score / 100) * circumference;
        scoreCircle.style.strokeDashoffset = offset;
        
        // Remove old classes
        scoreCircle.classList.remove('score-good', 'score-bad', 'score-neutral');
        scoreCircle.classList.add(`score-${status}`);

        // Update Score Label
        if (score >= 70) scoreLabel.textContent = "High Demand Expected";
        else if (score < 40) scoreLabel.textContent = "Low Demand Expected";
        else scoreLabel.textContent = "Moderate Demand Expected";

        renderPredictionChart(histLabels, histData, futureLabel, futureDataVal, status);
    }

    function renderPredictionChart(histLabels, histData, futureLabel, futureVal, status) {
        const ctx = document.getElementById('predictionChart').getContext('2d');

        if (predictionChartInstance) {
            predictionChartInstance.destroy();
        }

        if (!futureLabel) {
             // Inconclusive state, just render historical
             predictionDetails.textContent = "Insufficient data for detailed graph projection.";
             return; 
        }

        predictionDetails.textContent = `Projecting ${futureVal} units for selected product based on previous monthly totals.`;

        // Prepare Data arrays holding nulls where appropriate to split colors
        const fullLabels = [...histLabels, futureLabel];
        
        // Historical dataset
        const pastLineData = [...histData, null];
        
        // Future dataset (need last point of history to connect the line)
        const futureLineData = new Array(histData.length - 1).fill(null);
        futureLineData.push(histData[histData.length - 1]);
        futureLineData.push(futureVal);

        // Determine gradient based on status
        let colorMain = '#8b5cf6'; // Purple default
        let rgbMain = '139, 92, 246';
        if (status === 'good') { colorMain = '#10b981'; rgbMain = '16, 185, 129'; } // Green
        else if (status === 'bad') { colorMain = '#ef4444'; rgbMain = '239, 68, 68'; } // Red

        const gradient = ctx.createLinearGradient(0, 0, 0, 400);
        gradient.addColorStop(0, `rgba(${rgbMain}, 0.5)`);
        gradient.addColorStop(1, `rgba(${rgbMain}, 0.0)`);

        predictionChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: fullLabels,
                datasets: [
                    {
                        label: 'Historical Data',
                        data: pastLineData,
                        borderColor: '#64748b', // Grey for history
                        borderWidth: 2,
                        fill: false,
                        pointBackgroundColor: '#64748b',
                        pointRadius: 3
                    },
                    {
                        label: 'Projection',
                        data: futureLineData,
                        borderColor: colorMain,
                        backgroundColor: gradient,
                        borderWidth: 3,
                        borderDash: [5, 5], // Dashed line for prediction
                        fill: true,
                        pointBackgroundColor: '#fff',
                        pointBorderColor: colorMain,
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 7
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        labels: { color: '#e2e8f0', usePointStyle: true, boxWidth: 8 }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(255, 255, 255, 0.05)' }
                    },
                    x: {
                        grid: { display: false }
                    }
                },
                animation: {
                    duration: 1500,
                    easing: 'easeOutBounce'
                }
            }
        });
    }

});
