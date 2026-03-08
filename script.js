// Debt Payoff Planner Logic
let debts = [];
let timelineChart = null;
let interestChart = null;

// Initialize app
function initApp() {
    addDebt();
    document.getElementById('debtForm').addEventListener('submit', handleCalculate);
}

// Add a new debt input
function addDebt() {
    const id = Date.now();
    const debtsList = document.getElementById('debtsList');
    
    const debtItem = document.createElement('div');
    debtItem.className = 'debt-item';
    debtItem.id = `debt-${id}`;
    debtItem.innerHTML = `
        <input type="text" placeholder="Debt Name (e.g., Credit Card)" class="debt-name" required>
        <input type="number" placeholder="Balance ($)" class="debt-balance" step="100" min="0" required>
        <input type="number" placeholder="Interest Rate (%)" class="debt-rate" step="0.1" min="0" max="100" required>
        <input type="number" placeholder="Min Payment ($)" class="debt-minimum" step="10" min="0" required>
        <button type="button" class="remove-btn" onclick="removeDebt(${id})">✕</button>
    `;
    
    debtsList.appendChild(debtItem);
}

// Remove a debt
function removeDebt(id) {
    const element = document.getElementById(`debt-${id}`);
    if (element) {
        element.remove();
    }
}

// Collect debts from form
function collectDebts() {
    const debtItems = document.querySelectorAll('.debt-item');
    const collectedDebts = [];
    
    debtItems.forEach((item, index) => {
        const name = item.querySelector('.debt-name').value.trim() || `Debt ${index + 1}`;
        const balance = parseFloat(item.querySelector('.debt-balance').value);
        const rate = parseFloat(item.querySelector('.debt-rate').value);
        const minimum = parseFloat(item.querySelector('.debt-minimum').value);
        
        if (balance > 0 && rate >= 0 && minimum > 0) {
            collectedDebts.push({
                id: index,
                name: name,
                balance,
                annualRate: rate,
                rate: rate / 100 / 12, // Monthly rate
                minimum,
                originalBalance: balance
            });
        }
    });
    
    return collectedDebts;
}

// Calculate payoff using Debt Snowball (smallest balance first)
function calculateSnowball(debts, monthlyPayment, extraPayment) {
    let working = JSON.parse(JSON.stringify(debts));
    let schedule = [];
    let month = 0;
    let totalInterest = 0;
    
    // Sort by balance (smallest first)
    working.sort((a, b) => a.balance - b.balance);
    
    while (working.some(d => d.balance > 0.01) && month < 600) {
        month++;
        let totalPayment = monthlyPayment + (month === 1 ? extraPayment : 0);
        let monthlyInterest = 0;
        let paymentDistributed = false;
        let remainingPayment = totalPayment;
        
        // Apply interest
        for (let debt of working) {
            if (debt.balance > 0.01) {
                const interest = debt.balance * debt.rate;
                debt.balance += interest;
                monthlyInterest += interest;
                totalInterest += interest;
            }
        }
        
        // Distribute payment - minimum first, then extra to smallest balance
        for (let debt of working) {
            if (debt.balance > 0.01 && remainingPayment > 0.01) {
                const minPayment = Math.min(debt.minimum, remainingPayment);
                const payment = Math.min(debt.balance, minPayment);
                debt.balance -= payment;
                remainingPayment -= payment;
            }
        }
        
        // Apply remaining payment to smallest debt
        if (remainingPayment > 0.01) {
            const smallestDebt = working.find(d => d.balance > 0.01);
            if (smallestDebt) {
                const payment = Math.min(smallestDebt.balance, remainingPayment);
                smallestDebt.balance -= payment;
                remainingPayment -= payment;
            }
        }
        
        // Record first month for reference
        if (month <= 12) {
            const activeDebt = working.find(d => d.balance > 0.01);
            schedule.push({
                month,
                debtName: activeDebt ? activeDebt.name : 'Paid Off',
                payment: totalPayment,
                interest: monthlyInterest
            });
        }
    }
    
    return {
        months: month,
        totalInterest: Math.round(totalInterest * 100) / 100,
        schedule: schedule.slice(0, 12)
    };
}

// Calculate payoff using Debt Avalanche (highest interest rate first)
function calculateAvalanche(debts, monthlyPayment, extraPayment) {
    let working = JSON.parse(JSON.stringify(debts));
    let schedule = [];
    let month = 0;
    let totalInterest = 0;
    
    // Sort by interest rate (highest first)
    working.sort((a, b) => b.rate - a.rate);
    
    while (working.some(d => d.balance > 0.01) && month < 600) {
        month++;
        let totalPayment = monthlyPayment + (month === 1 ? extraPayment : 0);
        let monthlyInterest = 0;
        let remainingPayment = totalPayment;
        
        // Apply interest
        for (let debt of working) {
            if (debt.balance > 0.01) {
                const interest = debt.balance * debt.rate;
                debt.balance += interest;
                monthlyInterest += interest;
                totalInterest += interest;
            }
        }
        
        // Distribute payment - minimum first, then extra to highest rate
        for (let debt of working) {
            if (debt.balance > 0.01 && remainingPayment > 0.01) {
                const minPayment = Math.min(debt.minimum, remainingPayment);
                const payment = Math.min(debt.balance, minPayment);
                debt.balance -= payment;
                remainingPayment -= payment;
            }
        }
        
        // Apply remaining payment to highest interest debt
        if (remainingPayment > 0.01) {
            const highestRateDebt = working.find(d => d.balance > 0.01);
            if (highestRateDebt) {
                const payment = Math.min(highestRateDebt.balance, remainingPayment);
                highestRateDebt.balance -= payment;
                remainingPayment -= payment;
            }
        }
        
        // Record first month for reference
        if (month <= 12) {
            const activeDebt = working.find(d => d.balance > 0.01);
            schedule.push({
                month,
                debtName: activeDebt ? activeDebt.name : 'Paid Off',
                payment: totalPayment,
                interest: monthlyInterest
            });
        }
    }
    
    return {
        months: month,
        totalInterest: Math.round(totalInterest * 100) / 100,
        schedule: schedule.slice(0, 12)
    };
}

// Handle form submission
function handleCalculate(e) {
    e.preventDefault();
    
    const collectedDebts = collectDebts();
    if (collectedDebts.length === 0) {
        alert('Please add at least one debt');
        return;
    }
    
    const monthlyPayment = parseFloat(document.getElementById('monthlyPayment').value) || 0;
    const extraPayment = parseFloat(document.getElementById('extraPayment').value) || 0;
    
    if (monthlyPayment <= 0) {
        alert('Please enter a valid monthly payment');
        return;
    }
    
    // Calculate both strategies
    const snowball = calculateSnowball(collectedDebts, monthlyPayment, extraPayment);
    const avalanche = calculateAvalanche(collectedDebts, monthlyPayment, extraPayment);
    
    // Determine recommended strategy
    const savings = snowball.totalInterest - avalanche.totalInterest;
    const recommended = savings > 0 ? 'avalanche' : 'snowball';
    
    // Display results
    displayResults(snowball, avalanche, recommended, collectedDebts, monthlyPayment, extraPayment);
}

// Display results
function displayResults(snowball, avalanche, recommended, debts, monthlyPayment, extraPayment) {
    const resultsSection = document.getElementById('resultsSection');
    const emptyState = document.getElementById('emptyState');
    
    resultsSection.classList.remove('hidden');
    emptyState.classList.add('hidden');
    
    // Display strategy comparison
    const comparisonHTML = `
        <div class="strategy-card ${recommended === 'snowball' ? 'recommended' : ''}">
            <div class="strategy-title">
                🧊 Debt Snowball
                ${recommended === 'snowball' ? '<span class="badge">Recommended</span>' : ''}
            </div>
            <p class="strategy-subtitle">Pay smallest balance first for quick wins</p>
            <div class="strategy-metric">
                <div class="strategy-metric-label">Payoff Time</div>
                <div class="strategy-metric-value">${snowball.months} months</div>
            </div>
            <div class="strategy-metric">
                <div class="strategy-metric-label">Total Interest</div>
                <div class="strategy-metric-value">$${snowball.totalInterest.toLocaleString()}</div>
            </div>
        </div>
        
        <div class="strategy-card ${recommended === 'avalanche' ? 'recommended' : ''}">
            <div class="strategy-title">
                ⚡ Debt Avalanche
                ${recommended === 'avalanche' ? '<span class="badge">Recommended</span>' : ''}
            </div>
            <p class="strategy-subtitle">Pay highest interest rate first for math</p>
            <div class="strategy-metric">
                <div class="strategy-metric-label">Payoff Time</div>
                <div class="strategy-metric-value">${avalanche.months} months</div>
            </div>
            <div class="strategy-metric">
                <div class="strategy-metric-label">Total Interest</div>
                <div class="strategy-metric-value">$${avalanche.totalInterest.toLocaleString()}</div>
            </div>
        </div>
    `;
    
    document.getElementById('strategyComparison').innerHTML = comparisonHTML;
    
    // Display charts
    displayCharts(snowball, avalanche);
    
    // Display recommended schedule
    const recommendedResult = recommended === 'snowball' ? snowball : avalanche;
    
    displaySchedule(recommendedResult, recommended, debts);
}

// Display charts
function displayCharts(snowball, avalanche) {
    const ctx1 = document.getElementById('timelineChart').getContext('2d');
    const ctx2 = document.getElementById('interestChart').getContext('2d');
    
    // Destroy existing charts
    if (timelineChart) timelineChart.destroy();
    if (interestChart) interestChart.destroy();
    
    // Timeline chart
    timelineChart = new Chart(ctx1, {
        type: 'bar',
        data: {
            labels: ['Snowball', 'Avalanche'],
            datasets: [{
                label: 'Months to Payoff',
                data: [snowball.months, avalanche.months],
                backgroundColor: ['#3b82f6', '#60a5fa'],
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return value + ' mo';
                        }
                    }
                }
            }
        }
    });
    
    // Interest chart
    interestChart = new Chart(ctx2, {
        type: 'bar',
        data: {
            labels: ['Snowball', 'Avalanche'],
            datasets: [{
                label: 'Total Interest Paid',
                data: [snowball.totalInterest, avalanche.totalInterest],
                backgroundColor: ['#ef4444', '#f87171'],
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return '$' + value.toLocaleString();
                        }
                    }
                }
            }
        }
    });
}

// Display payoff schedule
function displaySchedule(result, strategy, debts) {
    const tbody = document.getElementById('scheduleBody');
    tbody.innerHTML = '';
    
    result.schedule.forEach((row, i) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>Month ${row.month}</strong></td>
            <td>${row.debtName}</td>
            <td><strong>$${row.payment.toFixed(2)}</strong></td>
            <td>See calculation</td>
            <td>$${row.interest.toFixed(2)}</td>
        `;
        tbody.appendChild(tr);
    });
}

// Format currency
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', initApp);