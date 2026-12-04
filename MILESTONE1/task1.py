# task1
# * write python code to list all models from gemini api key and prompt some to question to any
#  gemini model and print response with langchain


import os
from dotenv import load_dotenv
from google import genai
from langchain_google_genai import ChatGoogleGenerativeAI

# Load API key from .env
load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise ValueError("GEMINI_API_KEY not found in .env")

# --------------------------------
# 1. Connect to Gemini API
# --------------------------------

client = genai.Client(api_key=api_key)

# --------------------------------
# 2. List all available models
# --------------------------------

print("\n===== AVAILABLE GEMINI MODELS =====\n")

models = []

for model in client.models.list():

    # Only models that can generate content
    if "generateContent" in model.supported_actions:

        model_name = model.name.replace("models/", "")

        models.append(model_name)

        print(model_name)

# --------------------------------
# 3. Ask user to select a model
# --------------------------------

print("\n====================================")

model_name = input("\nEnter model name: ")

if model_name not in models:
    print("Invalid model name!")
    exit()

# --------------------------------
# 4. Create LangChain Gemini model
# --------------------------------

llm = ChatGoogleGenerativeAI(
    model=model_name,
    google_api_key=api_key,
    temperature=0.7
)

# --------------------------------
# 5. Ask a question
# --------------------------------

question = input("\nEnter your question: ")

response = llm.invoke(question)

# --------------------------------
# 6. Print response
# --------------------------------

print("\n===== GEMINI RESPONSE =====\n")

print(response.content[0][ "text" ])