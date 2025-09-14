/**
 * EMERGENCY ADMIN BUTTON FIX
 * Add this script to the admin page to override the button functions
 */

// Override the progressPhase function to work directly
window.progressPhase = async function(collection) {
    console.log('🔧 Direct progress phase:', collection);
    
    try {
        const response = await fetch(`http://localhost:5001/api/phase-fix/progress-phase/${collection}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        
        const result = await response.json();
        
        if (result.success) {
            alert(`✅ ${result.message}`);
            location.reload(); // Refresh the page
        } else {
            alert(`❌ Error: ${result.error}`);
        }
    } catch (error) {
        console.error('Progress error:', error);
        alert(`❌ Network error: ${error.message}`);
    }
};

// Override the resetPhase function to work directly
window.resetPhase = async function(collection) {
    console.log('🔧 Direct reset phase:', collection);
    
    if (!confirm(`Reset ${collection} to GTD phase?`)) return;
    
    try {
        const response = await fetch(`http://localhost:5001/api/phase-fix/reset-phase/${collection}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        
        const result = await response.json();
        
        if (result.success) {
            alert(`✅ ${result.message}`);
            location.reload(); // Refresh the page
        } else {
            alert(`❌ Error: ${result.error}`);
        }
    } catch (error) {
        console.error('Reset error:', error);
        alert(`❌ Network error: ${error.message}`);
    }
};

console.log('🔧 Emergency admin button fix loaded! Buttons will now work directly.');