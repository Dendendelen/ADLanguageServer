#include "analyzer_wrapper.hpp"
#include "tokens.hpp"
#include <fstream>
#include <cstdio>
#include <cstdlib>

Napi::FunctionReference AnalyzerWrapper::constructor;

Napi::Object AnalyzerWrapper::Init(Napi::Env env, Napi::Object exports) {
    Napi::Function func = DefineClass(env, "Analyzer", {
        InstanceMethod<&AnalyzerWrapper::Analyze>("analyze"),
        InstanceMethod<&AnalyzerWrapper::AnalyzeFile>("analyzeFile"),
        InstanceMethod<&AnalyzerWrapper::GetDiagnostics>("getDiagnostics"),
        InstanceMethod<&AnalyzerWrapper::GetDefinedNames>("getDefinedNames"),
        InstanceMethod<&AnalyzerWrapper::FindDefinition>("findDefinition"),
        InstanceMethod<&AnalyzerWrapper::Reset>("reset"),
        InstanceMethod<&AnalyzerWrapper::SetConfigPath>("setConfigPath")
    });
    
    constructor = Napi::Persistent(func);
    constructor.SuppressDestruct();
    
    exports.Set("Analyzer", func);
    
    return exports;
}

Napi::Object AnalyzerWrapper::NewInstance(Napi::Env env) {
    return constructor.New({});
}

AnalyzerWrapper::AnalyzerWrapper(const Napi::CallbackInfo& info)
    : Napi::ObjectWrap<AnalyzerWrapper>(info) {
    // Default config path - will create if needed
    configPath_ = "/tmp/adl_lsp_config.txt";
    EnsureDefaultConfig();
}

AnalyzerWrapper::~AnalyzerWrapper() {
    ClearState();
}

void AnalyzerWrapper::EnsureDefaultConfig() {
    // Create a minimal config file if it doesn't exist
    std::ifstream check(configPath_);
    if (!check.good()) {
        std::ofstream out(configPath_);
        if (out.is_open()) {
            // Write minimal default config entries
            // Add any required config entries here based on what ALILConverter needs
            out << "# ADL LSP Default Config\n";
            out.close();
        }
    }
}

void AnalyzerWrapper::ClearState() {
    definitions_.clear();
    diagnostics_.clear();
    analyzed_ = false;
}

Napi::Value AnalyzerWrapper::Reset(const Napi::CallbackInfo& info) {
    ClearState();
    return info.Env().Undefined();
}

Napi::Value AnalyzerWrapper::SetConfigPath(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Expected string argument for config path")
            .ThrowAsJavaScriptException();
        return env.Undefined();
    }
    
    configPath_ = info[0].As<Napi::String>().Utf8Value();
    return env.Undefined();
}

bool AnalyzerWrapper::IsBuiltin(const std::string& name) {
    // Common ADL built-in names
    static const std::set<std::string> builtins = {
        "abs", "sin", "cos", "tan", "sqrt", "log", "exp", "pow",
        "min", "max", "sum", "count", "size",
        "pt", "eta", "phi", "m", "E", "px", "py", "pz",
        "dR", "dPhi", "dEta",
        "ELE", "MUO", "JET", "BJET", "PHO", "MET", "TAU",
        "true", "false"
    };
    return builtins.count(name) > 0;
}

bool AnalyzerWrapper::DoAnalyze(const std::string& filepath) {
    try {
        // Create lexer and read file
        auto lexer = std::make_unique<Lexer>();
        lexer->read_lines(filepath, false);
        lexer->erase_whitespace();
        
        // Create parser - takes ownership of lexer
        auto parser = std::make_unique<Parser>(lexer.release());
        parser->parse();
        
        PNode root = parser->get_root();
        if (!root) {
            diagnostics_.push_back({1, 1, 1, 1, "Failed to parse: no AST root", 1});
            return false;
        }
        
        // Collect definitions first
        CollectDefinitions(root);
        
        // Then analyze references
        AnalyzeReferences(root);
        
        // Run ALIL conversion for deeper semantic analysis
        try {
            EnsureDefaultConfig();
            Config config(configPath_);
            ALILConverter converter(config);
            converter.visitation(root);
            // If we get here, semantic analysis passed
        } catch (const AnalysisLevelConversionException& e) {
            // Extract line/column from exception message if possible
            // For now, just report at line 1
            diagnostics_.push_back({1, 1, 1, 1, std::string("Semantic error: ") + e.what(), 1});
        } catch (const std::exception& e) {
            // Other errors during ALIL conversion
            diagnostics_.push_back({1, 1, 1, 1, std::string("Analysis error: ") + e.what(), 2});
        }
        
        analyzed_ = true;
        return true;
        
    } catch (const LexingException& e) {
        diagnostics_.push_back({1, 1, 1, 1, std::string("Lexer error: ") + e.what(), 1});
        return false;
        
    } catch (const ParsingException& e) {
        diagnostics_.push_back({1, 1, 1, 1, std::string("Parser error: ") + e.what(), 1});
        return false;
        
    } catch (const std::exception& e) {
        diagnostics_.push_back({1, 1, 1, 1, std::string("Exception: ") + e.what(), 1});
        return false;
    }
}

Napi::Value AnalyzerWrapper::Analyze(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Expected string argument for source code")
            .ThrowAsJavaScriptException();
        return env.Null();
    }
    
    std::string source = info[0].As<Napi::String>().Utf8Value();
    
    ClearState();
    
    // Write to temp file since Lexer reads from file
    std::string tempFile = "/tmp/adl_analyze_" + std::to_string(reinterpret_cast<uintptr_t>(this)) + ".adl";
    
    std::ofstream out(tempFile);
    if (!out.is_open()) {
        diagnostics_.push_back({1, 1, 1, 1, "Failed to create temporary file", 1});
        return Napi::Boolean::New(env, false);
    }
    out << source;
    out.close();
    
    bool success = DoAnalyze(tempFile);
    
    std::remove(tempFile.c_str());
    
    return Napi::Boolean::New(env, success);
}

Napi::Value AnalyzerWrapper::AnalyzeFile(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Expected string argument for file path")
            .ThrowAsJavaScriptException();
        return env.Null();
    }
    
    std::string filepath = info[0].As<Napi::String>().Utf8Value();
    
    ClearState();
    
    bool success = DoAnalyze(filepath);
    
    return Napi::Boolean::New(env, success);
}

void AnalyzerWrapper::CollectDefinitions(PNode node) {
    if (!node) return;
    
    AST_type type = node->get_ast_type();
    
    // Check if this is a definition node
    if ((type == AST_type::DEFINITION ||
         type == AST_type::OBJECT ||
         type == AST_type::REGION ||
         type == AST_type::COMPOSITE) && node->has_token()) {
        
        PToken tok = node->get_token();
        std::string name = tok->get_lexeme();
        
        std::string kind;
        switch (type) {
            case AST_type::DEFINITION: kind = "definition"; break;
            case AST_type::OBJECT:     kind = "object"; break;
            case AST_type::REGION:     kind = "region"; break;
            case AST_type::COMPOSITE:  kind = "composite"; break;
            default:                   kind = "unknown"; break;
        }
        
        definitions_[name] = {tok->get_line(), tok->get_column(), kind};
    }
    
    // Get children for further processing
    auto children = node->get_children();
    
    // Also check for VARNAME children that define names
    if ((type == AST_type::DEFINITION ||
         type == AST_type::OBJECT ||
         type == AST_type::REGION ||
         type == AST_type::COMPOSITE) && !node->has_token()) {
        // Name might be in first VARNAME child
        for (size_t i = 0; i < children.size(); i++) {
            PNode child = children[i];
            if (child && child->has_token()) {
                PToken tok = child->get_token();
                if (tok->get_token_type() == Token_type::VARNAME) {
                    std::string name = tok->get_lexeme();
                    std::string kind;
                    switch (type) {
                        case AST_type::DEFINITION: kind = "definition"; break;
                        case AST_type::OBJECT:     kind = "object"; break;
                        case AST_type::REGION:     kind = "region"; break;
                        case AST_type::COMPOSITE:  kind = "composite"; break;
                        default:                   kind = "unknown"; break;
                    }
                    definitions_[name] = {tok->get_line(), tok->get_column(), kind};
                    break;
                }
            }
        }
    }
    
    // Recurse into children
    for (size_t i = 0; i < children.size(); i++) {
        CollectDefinitions(children[i]);
    }
}

void AnalyzerWrapper::AnalyzeReferences(PNode node) {
    if (!node) return;
    
    AST_type type = node->get_ast_type();
    
    // Check for references (VARNAME tokens that aren't definitions)
    if (type == AST_type::VARYING_TERMINAL && node->has_token()) {
        PToken tok = node->get_token();
        std::string name = tok->get_lexeme();
        
        // Check if this name is defined or is a builtin
        if (!definitions_.count(name) && !IsBuiltin(name)) {
            int line = tok->get_line();
            int col = tok->get_column();
            diagnostics_.push_back({
                line, col, line, col + static_cast<int>(name.length()),
                "Undefined reference: " + name,
                2  // Warning
            });
        }
    }
    
    // Recurse into children
    auto children = node->get_children();
    for (size_t i = 0; i < children.size(); i++) {
        AnalyzeReferences(children[i]);
    }
}

Napi::Value AnalyzerWrapper::GetDiagnostics(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    Napi::Array result = Napi::Array::New(env, diagnostics_.size());
    
    for (size_t i = 0; i < diagnostics_.size(); i++) {
        const auto& diag = diagnostics_[i];
        Napi::Object obj = Napi::Object::New(env);
        obj.Set("line", Napi::Number::New(env, diag.line));
        obj.Set("column", Napi::Number::New(env, diag.column));
        obj.Set("endLine", Napi::Number::New(env, diag.endLine));
        obj.Set("endColumn", Napi::Number::New(env, diag.endColumn));
        obj.Set("message", Napi::String::New(env, diag.message));
        obj.Set("severity", Napi::Number::New(env, diag.severity));
        result.Set(static_cast<uint32_t>(i), obj);
    }
    
    return result;
}

Napi::Value AnalyzerWrapper::GetDefinedNames(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    Napi::Object result = Napi::Object::New(env);
    
    for (const auto& [name, defInfo] : definitions_) {
        Napi::Object obj = Napi::Object::New(env);
        obj.Set("line", Napi::Number::New(env, defInfo.line));
        obj.Set("column", Napi::Number::New(env, defInfo.column));
        obj.Set("kind", Napi::String::New(env, defInfo.kind));
        result.Set(name, obj);
    }
    
    return result;
}

Napi::Value AnalyzerWrapper::FindDefinition(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1 || !info[0].IsString()) {
        return env.Null();
    }
    
    std::string name = info[0].As<Napi::String>().Utf8Value();
    
    auto it = definitions_.find(name);
    if (it != definitions_.end()) {
        Napi::Object result = Napi::Object::New(env);
        result.Set("name", Napi::String::New(env, name));
        result.Set("line", Napi::Number::New(env, it->second.line));
        result.Set("column", Napi::Number::New(env, it->second.column));
        result.Set("kind", Napi::String::New(env, it->second.kind));
        return result;
    }
    
    return env.Null();
}