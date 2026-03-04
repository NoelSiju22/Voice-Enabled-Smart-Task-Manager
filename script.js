// Global array to hold the task objects
let tasks = [];
let currentFilter = 'all';

// --- DOM Element References ---
const taskInput = document.getElementById('taskInput');
const taskPriority = document.getElementById('taskPriority');
const addButton = document.getElementById('addButton');
const voiceButton = document.getElementById('voiceButton');
const taskList = document.getElementById('taskList');
const filterButtons = document.querySelectorAll('.filter-buttons button');
const clearCompletedButton = document.getElementById('clearCompletedButton');

// --- Core Functionality ---

// Load tasks from Local Storage on initial load
function loadTasks() {
    const storedTasks = localStorage.getItem('tasks');
    if (storedTasks) {
        tasks = JSON.parse(storedTasks);
    }
    renderTasks();
}

// Save tasks array to Local Storage
function saveTasks() {
    localStorage.setItem('tasks', JSON.stringify(tasks));
}

// Add a new task (Updated for Priority)
function addTask(text, priority) {
    // Get values from input if not passed from Voice Control
    const taskText = text || taskInput.value.trim();
    const taskPrio = priority || taskPriority.value;

    if (taskText === "") {
        alert("Please enter a task.");
        return;
    }

    const newTask = {
        id: Date.now(), 
        text: taskText,
        completed: false,
        priority: taskPrio // Save the priority
    };

    tasks.push(newTask);
    saveTasks();
    taskInput.value = ''; // Clear input
    taskPriority.value = 'medium'; // Reset priority
    renderTasks();
}

// Toggle a task's completed status
function toggleComplete(id) {
    const taskIndex = tasks.findIndex(task => task.id === id);
    if (taskIndex > -1) {
        tasks[taskIndex].completed = !tasks[taskIndex].completed;
        saveTasks();
        renderTasks();
    }
}

// Delete a task
function deleteTask(id) {
    tasks = tasks.filter(task => task.id !== id);
    saveTasks();
    renderTasks();
}

// Clear all completed tasks
function clearCompleted() {
    tasks = tasks.filter(task => !task.completed);
    saveTasks();
    renderTasks();
}

// --- Rendering, Sorting, and Filtering ---

// Sorting function: High > Medium > Low, then by completion status
function sortTasks(taskArray) {
    const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
    
    return taskArray.sort((a, b) => {
        // 1. Sort by completion (Incomplete tasks first)
        if (a.completed !== b.completed) {
            return a.completed ? 1 : -1;
        }
        // 2. Sort by priority (High priority tasks first)
        return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
}

// Function to create the HTML for a single task item
function createTaskElement(task) {
    const li = document.createElement('li');
    // Add both 'completed' and 'priority-X' classes
    li.className = `task-item ${task.completed ? 'completed' : ''} priority-${task.priority}`;
    li.dataset.id = task.id;

    // Task content (Checkbox and Text)
    const contentDiv = document.createElement('div');
    contentDiv.className = 'task-content';
    contentDiv.addEventListener('click', () => toggleComplete(task.id));

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.completed;
    checkbox.addEventListener('click', (e) => e.stopPropagation()); 

    const textSpan = document.createElement('span');
    textSpan.className = 'task-text';
    textSpan.textContent = task.text;

    contentDiv.appendChild(checkbox);
    contentDiv.appendChild(textSpan);

    // Delete button
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-button';
    deleteBtn.textContent = '×';
    deleteBtn.addEventListener('click', () => deleteTask(task.id));

    li.appendChild(contentDiv);
    li.appendChild(deleteBtn);

    return li;
}

// Render the filtered tasks to the DOM
function renderTasks() {
    taskList.innerHTML = ''; // Clear the current list

    // 1. Apply the filter
    const filteredTasks = tasks.filter(task => {
        if (currentFilter === 'active') {
            return !task.completed;
        } else if (currentFilter === 'completed') {
            return task.completed;
        } else if (currentFilter === 'high-priority') { 
            return task.priority === 'high' && !task.completed;
        } else {
            return true; // 'all' filter
        }
    });
    
    // 2. Sort the filtered tasks
    const sortedTasks = sortTasks(filteredTasks);

    // 3. Create and append task elements
    sortedTasks.forEach(task => {
        const taskElement = createTaskElement(task);
        taskList.appendChild(taskElement);
    });

    // Update the visibility of the Clear Completed button
    const hasCompletedTasks = tasks.some(task => task.completed);
    clearCompletedButton.style.display = hasCompletedTasks ? 'inline-block' : 'none';
}

// Function to handle filter button clicks
function setFilter(filterType) {
    currentFilter = filterType;
    
    // Update active button styling
    filterButtons.forEach(button => {
        button.classList.remove('active');
        if (button.dataset.filter === filterType) {
            button.classList.add('active');
        }
    });
    
    renderTasks();
}

// --- Voice Control Feature (Web Speech API) ---

// --- Voice Control Feature (Web Speech API) ---

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

// 1. Check if the browser supports Speech Recognition
if (SpeechRecognition) {
    const recognition = new SpeechRecognition();
    recognition.continuous = false; 
    recognition.lang = 'en-US';
    recognition.interimResults = false; 
    recognition.maxAlternatives = 1;

    let listeningTimer = null; 
    const MAX_LISTEN_TIME = 10; 
    
    // Flag to prevent double-starting recognition
    let isListening = false; 

    // Helper function to stop listening and clean up
    const stopListening = (reason) => {
        if (isListening) {
            recognition.stop();
        }
        voiceButton.classList.remove('listening');
        taskInput.placeholder = "Add a new task...";
        clearInterval(listeningTimer);
        isListening = false;
        console.log(`Listening stopped: ${reason}`);
    };

    voiceButton.addEventListener('click', () => {
        // Prevent starting if already listening
        if (isListening) {
            stopListening('User requested stop');
            return;
        }
        
        // **Critical Fix:** Wrap start in a try/catch for immediate permission issues
        try {
            recognition.start();
        } catch (error) {
            // This catches errors like recognition already starting (less common)
            // or immediate security denials.
            console.error("Failed to start recognition:", error);
            alert("Error starting voice input. Check if your browser is blocking microphone access.");
            stopListening('Start error');
        }
    });

    recognition.onstart = () => {
        isListening = true;
        voiceButton.classList.add('listening');
        taskInput.placeholder = `Listening... ${MAX_LISTEN_TIME}s remaining. Say 'Add [Task] priority [High/Medium/Low]'`;

        // Start the visual timer
        let timeLeft = MAX_LISTEN_TIME;
        listeningTimer = setInterval(() => {
            timeLeft--;
            if (timeLeft <= 0) {
                // If timeout, call stop. onend will handle the cleanup.
                recognition.stop(); 
            } else {
                taskInput.placeholder = `Listening... ${timeLeft}s remaining. Say 'Add [Task] priority [High/Medium/Low]'`;
            }
        }, 1000);
    };

    // onend fires when recognition stops, regardless of how it was stopped (timeout, stop(), or result)
    recognition.onend = () => {
        // Clean up UI state
        stopListening('Recognition ended'); 
    };

    recognition.onresult = (event) => {
        // No need to call stopListening here; onend will fire immediately after onresult.
        
        const transcript = event.results[0][0].transcript.trim().toLowerCase();
        
        // Command parsing logic
        if (transcript.startsWith('add')) {
            let taskText = transcript.replace('add', '').trim();
            let taskPriority = 'medium'; 
            
            const priorityKeywords = {
                'high': ['high', 'important', 'urgent', 'asap'],
                'medium': ['medium', 'normal'],
                'low': ['low', 'later', 'when you have time', 'not urgent']
            };

            let priorityFound = false;

            for (const [prioKey, keywords] of Object.entries(priorityKeywords)) {
                for (const keyword of keywords) {
                    if (taskText.includes(keyword)) {
                        taskPriority = prioKey;
                        
                        // Clean the text by removing the priority keyword and anything after it
                        const priorityPhraseIndex = taskText.lastIndexOf(keyword);
                        taskText = taskText.substring(0, priorityPhraseIndex).trim();

                        priorityFound = true;
                        break; 
                    }
                }
                if (priorityFound) break; 
            }
            
            // Final cleanup of the task text
            taskText = taskText.replace('priority', '').trim();

            if (taskText === "") {
                 alert("Voice input received but the task description was too short or unclear. Try again.");
                 return;
            }

            taskText = taskText.charAt(0).toUpperCase() + taskText.slice(1);
            
            addTask(taskText, taskPriority); 
        } else {
            alert(`Voice command not recognized: "${transcript}". Please start your command with "Add".`);
        }
    };

    // **IMPROVED ERROR HANDLING**
    recognition.onerror = (event) => {
        stopListening('Error occurred');
        console.error('Speech recognition error:', event.error);
        
        let errorMessage = `Error: ${event.error}.`;

        if (event.error === 'not-allowed') {
            errorMessage += "\n\nCRITICAL: Microphone access was denied by the browser or system. You must allow microphone permissions for this feature to work.";
        } else if (event.error === 'no-speech') {
            errorMessage += "\n\nTIP: No speech was detected. Please make sure your microphone is working and speak clearly.";
        } else if (event.error === 'service-not-allowed') {
            errorMessage += "\n\nSECURITY: This feature often requires the page to be served over HTTPS or via a local development server (like Live Server). Double-clicking the HTML file might cause this.";
        }

        alert(errorMessage);
    };
} else {
    // Gracefully handle lack of support for the Speech API
    voiceButton.style.display = 'none';
    console.warn("Web Speech API not supported in this browser.");
}


// --- Event Listeners ---

// 1. Add Task Button Click
addButton.addEventListener('click', () => addTask());

// 2. Add Task on 'Enter' Key Press
taskInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        addTask();
    }
});

// 3. Filtering Buttons
filterButtons.forEach(button => {
    button.addEventListener('click', (e) => {
        setFilter(e.target.dataset.filter);
    });
});

// 4. Clear Completed Button
clearCompletedButton.addEventListener('click', clearCompleted);

// --- Initialization ---
document.addEventListener('DOMContentLoaded', loadTasks);