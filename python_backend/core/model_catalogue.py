# Aethelred Engine - Model Catalogue
# This file serves as a centralized, curated list of recommended LLMs for various tasks.
# It provides metadata to the UI for model selection, allowing users to make informed choices.

MODEL_CATALOGUE = {
    "huggingface": [
        {
            "id": "HuggingFaceH4/zephyr-7b-beta",
            "name": "Zephyr 7B Beta",
            "provider": "Hugging Face",
            "explanation": "A fine-tuned version of Mistral 7B that is trained on a mix of publicly available and synthetic datasets. It is optimized for chat and instruction following.",
            "strengths": "Excellent for conversational AI, summarization, and creative writing. Strong general-purpose capabilities with good performance for its size.",
            "weaknesses": "As a 7B model, it can lack the deep reasoning and complex instruction-following capabilities of much larger models. May require more detailed prompting for niche tasks."
        },
        {
            "id": "mistralai/Mistral-7B-Instruct-v0.2",
            "name": "Mistral 7B Instruct",
            "provider": "Hugging Face",
            "explanation": "The instruction-tuned version of the base Mistral 7B model. Optimized for following direct commands and is highly efficient.",
            "strengths": "Top-tier performance for a 7B model. Excels at instruction following, code generation, and tasks requiring logical reasoning. Very fast and cost-effective.",
            "weaknesses": "Less focused on conversational tone compared to chat-tuned models like Zephyr. Can be overly verbose if not properly instructed."
        },
        {
            "id": "meta-llama/Llama-2-70b-chat-hf",
            "name": "Llama 2 70B Chat",
            "provider": "Hugging Face",
            "explanation": "The 70-billion parameter chat model from Meta. A powerful, general-purpose model with a large context window and strong reasoning abilities.",
            "strengths": "Capable of complex, multi-turn conversations and nuanced reasoning. Excellent for brainstorming, in-depth analysis, and as a powerful generalist agent.",
            "weaknesses": "Requires significant computational resources (high VRAM). Slower and more expensive to run than smaller models. May require a Pro subscription for API access depending on the provider."
        },
        {
            "id": "codellama/CodeLlama-34b-Instruct-hf",
            "name": "Code Llama 34B Instruct",
            "provider": "Hugging Face",
            "explanation": "A specialized version of Llama 2, fine-tuned for code generation, completion, and explanation tasks.",
            "strengths": "State-of-the-art performance for code-related tasks across multiple languages (Python, C++, Java, etc.). Can explain code, write documentation, and debug.",
            "weaknesses": "Highly specialized for code. While it can perform other tasks, its general reasoning and creative writing skills are not as strong as general-purpose chat models."
        }
    ],
    "google": [
        {
            "id": "gemini-2.0-pro",
            "name": "Gemini 2.0 Pro",
            "provider": "Google",
            "explanation": "Google's flagship, high-performance model with a very large context window and strong multimodal capabilities. (Future Development)",
            "strengths": "Excellent at handling very long contexts, complex reasoning, and understanding both text and images seamlessly.",
            "weaknesses": "Currently not the primary model for this system. Integration is planned for a future development phase."
        }
    ]
}
