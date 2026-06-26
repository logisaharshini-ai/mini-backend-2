require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8080;
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.warn('MONGODB_URI not set in .env. Starting without MongoDB.');
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true }
});

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  completed: { type: Boolean, default: false }
});

let User;
let Task;
const users = [];
const tasks = [];
let useMongo = false;

async function initDatabase() {
  if (!MONGODB_URI) {
    console.warn('MONGODB_URI not set. Starting in-memory mode without MongoDB.');
    return;
  }

  try {
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    User = mongoose.model('User', userSchema);
    Task = mongoose.model('Task', taskSchema);
    useMongo = true;
    console.log('Connected to MongoDB Atlas');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    console.warn('Continuing in in-memory mode without MongoDB.');
  }
}

const findUserByEmail = async (email) => {
  if (useMongo) {
    return User.findOne({ email }).lean();
  }
  return users.find((user) => user.email === email) || null;
};

const findUserByCredentials = async (email, password) => {
  if (useMongo) {
    return User.findOne({ email, password }).lean();
  }
  return users.find((user) => user.email === email && user.password === password) || null;
};

const createUserRecord = async ({ name, email, password }) => {
  if (useMongo) {
    const user = new User({ name, email, password });
    return user.save();
  }

  const user = { name, email, password };
  users.push(user);
  return user;
};

const listTasks = async () => {
  if (useMongo) {
    return Task.find().lean();
  }
  return tasks;
};

const createTaskRecord = async (title) => {
  if (useMongo) {
    const task = new Task({ title });
    return task.save();
  }

  const task = { title, completed: false };
  tasks.push(task);
  return task;
};

initDatabase();

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const user = await findUserByCredentials(email, password);

  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  return res.json({ message: 'Login successful.', user: { email: user.email, name: user.name } });
});

app.post('/api/register', async (req, res) => {
  const { email, password, name } = req.body;

  if (!email || !password || !name) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }

  const existing = await findUserByEmail(email);

  if (existing) {
    return res.status(400).json({ error: 'A user with this email already exists.' });
  }

  const user = await createUserRecord({ email, password, name });

  return res.status(201).json({ message: 'Registration successful.', user: { email, name } });
});

app.get('/api/tasks', async (req, res) => {
  const allTasks = await listTasks();
  res.json({ tasks: allTasks });
});

app.post('/api/tasks', async (req, res) => {
  const { title } = req.body;

  if (!title) {
    return res.status(400).json({ error: 'Task title is required.' });
  }

  const newTask = await createTaskRecord(title);
  res.status(201).json({ message: 'Task created.', task: newTask });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
