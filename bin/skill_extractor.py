import json
import hashlib
from datetime import datetime

class SkillLibrary:
    def __init__(self, library_path="./.aegis/skills/"):
        self.path = library_path

    def abstract_skill(self, name, code, metadata):
        """
        Transforms raw code into a 'Skill Block' with semantic metadata.
        """
        skill_id = hashlib.md5(name.encode()).hexdigest()[:8]
        skill_payload = {
            "skill_id": skill_id,
            "name": name,
            "abstraction_date": datetime.now().isoformat(),
            "environment": metadata.get('env'),
            "dependencies": metadata.get('deps'),
            "usage_pattern": metadata.get('usage'),
            "code_snippet": code
        }
        
        file_path = f"{self.path}{name.lower().replace(' ', '_')}_{skill_id}.json"
        with open(file_path, 'w') as f:
            json.dump(skill_payload, f, indent=4)
        
        return f"Skill '{name}' archived successfully as {skill_id}."

# Example Usage by Agent:
# lib = SkillLibrary()
# lib.abstract_skill("JWT FastAPI Middleware", "def auth_wrapper()...", {"env": "Python 3.12", "deps": ["fastapi", "pyjwt"]})
