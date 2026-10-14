#include "parser_wrapper.hpp"
#include "tokens.hpp"
#include <sstream>
#include <fstream>
#include <cstdio>

Napi::FunctionReference ParserWrapper::constructor;

Napi::Object ParserWrapper::Init(Napi::Env env, Napi::Object exports) {
    Napi::Function func = DefineClass(env, "Parser", {
        InstanceMethod<&ParserWrapper::Parse>("parse"),
        InstanceMethod<&ParserWrapper::ParseFile>("parseFile"),
        InstanceMethod<&ParserWrapper::GetAST>("getAST"),
        InstanceMethod<&ParserWrapper::GetErrors>("getErrors"),
        InstanceMethod<&ParserWrapper::GetSymbols>("getSymbols"),
        InstanceMethod<&ParserWrapper::GetFlatSymbols>("getFlatSymbols"),
        InstanceMethod<&ParserWrapper::Reset>("reset"),
        
        StaticMethod<&ParserWrapper::AstTypeToString>("astTypeToString"),
        StaticMethod<&ParserWrapper::GetAstTypes>("getAstTypes")
    });
    
    constructor = Napi::Persistent(func);
    constructor.SuppressDestruct();
    
    exports.Set("Parser", func);
    
    return exports;
}

Napi::Object ParserWrapper::NewInstance(Napi::Env env) {
    return constructor.New({});
}

ParserWrapper::ParserWrapper(const Napi::CallbackInfo& info)
    : Napi::ObjectWrap<ParserWrapper>(info) {
    // Lexer and Parser will be created fresh for each parse
}

ParserWrapper::~ParserWrapper() {
    ClearState();
}

void ParserWrapper::ClearState() {
    errors_.clear();
    parsed_ = false;
    parser_.reset();
    lexer_.reset();
}

Napi::Value ParserWrapper::Reset(const Napi::CallbackInfo& info) {
    ClearState();
    return info.Env().Undefined();
}

Napi::Value ParserWrapper::Parse(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Expected string argument for source code")
            .ThrowAsJavaScriptException();
        return env.Null();
    }
    
    std::string source = info[0].As<Napi::String>().Utf8Value();
    
    ClearState();
    
    try {
        // Write source to temp file since Lexer reads from file
        std::string tempFile = "/tmp/adl_parse_" + std::to_string(reinterpret_cast<uintptr_t>(this)) + ".adl";
        
        std::ofstream out(tempFile);
        if (!out.is_open()) {
            errors_.push_back("Failed to create temporary file for parsing");
            return Napi::Boolean::New(env, false);
        }
        out << source;
        out.close();
        
        // Create lexer and read file
        lexer_ = std::make_unique<Lexer>();
        lexer_->read_lines(tempFile, false);
        lexer_->erase_whitespace();
        
        // Parser takes Lexer* - pass raw pointer, Parser will manage it
        parser_ = std::make_unique<Parser>(lexer_.release());
        parser_->parse();  // parse() returns void, tree is internal to Parser
        
        parsed_ = true;
        
        std::remove(tempFile.c_str());
        
        return Napi::Boolean::New(env, errors_.empty());
        
    } catch (const LexingException& ex) {
        errors_.push_back(std::string("Lexer error: ") + ex.what());
        return Napi::Boolean::New(env, false);
        
    } catch (const ParsingException& ex) {
        errors_.push_back(std::string("Parser error: ") + ex.what());
        return Napi::Boolean::New(env, false);
        
    } catch (const std::exception& ex) {
        errors_.push_back(std::string("Exception: ") + ex.what());
        return Napi::Boolean::New(env, false);
    }
}

Napi::Value ParserWrapper::ParseFile(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Expected string argument for file path")
            .ThrowAsJavaScriptException();
        return env.Null();
    }
    
    std::string filepath = info[0].As<Napi::String>().Utf8Value();
    
    ClearState();
    
    try {
        // Create lexer and read file
        lexer_ = std::make_unique<Lexer>();
        lexer_->read_lines(filepath, false);
        lexer_->erase_whitespace();
        
        // Parser takes Lexer* - pass raw pointer
        parser_ = std::make_unique<Parser>(lexer_.release());
        parser_->parse();  // parse() returns void
        
        parsed_ = true;
        
        return Napi::Boolean::New(env, errors_.empty());
        
    } catch (const LexingException& ex) {
        errors_.push_back(std::string("Lexer error: ") + ex.what());
        return Napi::Boolean::New(env, false);
        
    } catch (const ParsingException& ex) {
        errors_.push_back(std::string("Parser error: ") + ex.what());
        return Napi::Boolean::New(env, false);
        
    } catch (const std::exception& ex) {
        errors_.push_back(std::string("Exception: ") + ex.what());
        return Napi::Boolean::New(env, false);
    }
}

Napi::Object ParserWrapper::NodeToJS(Napi::Env env, PNode node, int depth) {
    Napi::Object obj = Napi::Object::New(env);
    
    if (!node) {
        obj.Set("type", static_cast<int>(AST_type::ERROR));
        obj.Set("typeName", "NULL_NODE");
        obj.Set("depth", depth);
        obj.Set("children", Napi::Array::New(env, 0));
        return obj;
    }
    
    AST_type astType = node->get_ast_type();
    
    obj.Set("type", Napi::Number::New(env, static_cast<int>(astType)));
    obj.Set("typeName", Napi::String::New(env, node->get_ast_type_as_string()));
    obj.Set("depth", Napi::Number::New(env, depth));
    
    if (node->has_token()) {
        PToken token = node->get_token();
        obj.Set("line", Napi::Number::New(env, token->get_line()));
        obj.Set("column", Napi::Number::New(env, token->get_column()));
        obj.Set("lexeme", Napi::String::New(env, token->get_lexeme()));
        obj.Set("tokenType", Napi::Number::New(env, static_cast<int>(token->get_token_type())));
        obj.Set("tokenTypeName", Napi::String::New(env, token->get_token_type_as_string()));
    }
    
    auto children = node->get_children();
    Napi::Array childArray = Napi::Array::New(env, children.size());
    
    for (size_t i = 0; i < children.size(); i++) {
        childArray.Set(static_cast<uint32_t>(i), NodeToJS(env, children[i], depth + 1));
    }
    
    obj.Set("children", childArray);
    
    return obj;
}

int ParserWrapper::AstTypeToLspSymbolKind(AST_type type) {
    // LSP SymbolKind values
    constexpr int File = 1;
    constexpr int Module = 2;
    constexpr int Class = 5;
    constexpr int Method = 6;
    constexpr int Property = 7;
    constexpr int Field = 8;
    constexpr int Function = 12;
    constexpr int Variable = 13;
    constexpr int Array = 18;
    constexpr int Struct = 23;
    
    (void)File; (void)Module; // Suppress unused warnings
    
    switch (type) {
        case AST_type::DEFINITION:      return Variable;
        case AST_type::OBJECT:          return Class;
        case AST_type::REGION:          return Method;
        case AST_type::COMPOSITE:       return Struct;
        case AST_type::TABLE_DEF:       return Struct;
        case AST_type::HISTO_LIST:      return Array;
        case AST_type::HISTOGRAM:       return Field;
        case AST_type::HISTOLIST_HISTOGRAM: return Field;
        case AST_type::REGION_HISTOGRAM: return Field;
        case AST_type::EXTERN_FUN:      return Function;
        case AST_type::EXTERN_ATTR:     return Property;
        case AST_type::EXTERN_PARTICLE: return Class;
        case AST_type::USER_FUNCTION:   return Function;
        case AST_type::INFO:            return Module;
        case AST_type::INPUT:           return File;
        default:                        return Variable;
    }
}

std::string ParserWrapper::AstTypeToKindString(AST_type type) {
    switch (type) {
        case AST_type::DEFINITION:      return "definition";
        case AST_type::OBJECT:          return "object";
        case AST_type::REGION:          return "region";
        case AST_type::COMPOSITE:       return "composite";
        case AST_type::TABLE_DEF:       return "table";
        case AST_type::HISTO_LIST:      return "histolist";
        case AST_type::HISTOGRAM:       return "histogram";
        case AST_type::HISTOLIST_HISTOGRAM: return "histogram";
        case AST_type::REGION_HISTOGRAM: return "histogram";
        case AST_type::EXTERN_FUN:      return "extern_function";
        case AST_type::EXTERN_ATTR:     return "extern_attribute";
        case AST_type::EXTERN_PARTICLE: return "extern_particle";
        case AST_type::USER_FUNCTION:   return "function";
        case AST_type::INFO:            return "info";
        default:                        return "unknown";
    }
}

bool ParserWrapper::IsSymbolNode(AST_type type) {
    switch (type) {
        case AST_type::DEFINITION:
        case AST_type::OBJECT:
        case AST_type::REGION:
        case AST_type::COMPOSITE:
        case AST_type::TABLE_DEF:
        case AST_type::HISTO_LIST:
        case AST_type::HISTOGRAM:
        case AST_type::HISTOLIST_HISTOGRAM:
        case AST_type::REGION_HISTOGRAM:
        case AST_type::EXTERN_FUN:
        case AST_type::EXTERN_ATTR:
        case AST_type::EXTERN_PARTICLE:
            return true;
        default:
            return false;
    }
}

Napi::Object ParserWrapper::SymbolFromNode(Napi::Env env, PNode node) {
    Napi::Object sym = Napi::Object::New(env);
    
    AST_type type = node->get_ast_type();
    std::string name = "";
    int line = 0;
    int column = 0;
    int endColumn = 0;
    
    // Try to get name from token
    if (node->has_token()) {
        PToken token = node->get_token();
        name = token->get_lexeme();
        line = token->get_line();
        column = token->get_column();
        endColumn = column + static_cast<int>(name.length());
    }
    
    // For some node types, the name is in the first VARNAME child
    auto children = node->get_children();
    if (name.empty() && !children.empty()) {
        for (size_t i = 0; i < children.size(); i++) {
            PNode child = children[i];
            if (child && child->has_token()) {
                PToken token = child->get_token();
                if (token->get_token_type() == Token_type::VARNAME) {
                    name = token->get_lexeme();
                    line = token->get_line();
                    column = token->get_column();
                    endColumn = column + static_cast<int>(name.length());
                    break;
                }
            }
        }
    }
    
    sym.Set("name", Napi::String::New(env, name));
    sym.Set("kind", Napi::String::New(env, AstTypeToKindString(type)));
    sym.Set("line", Napi::Number::New(env, line));
    sym.Set("column", Napi::Number::New(env, column));
    sym.Set("endLine", Napi::Number::New(env, line));
    sym.Set("endColumn", Napi::Number::New(env, endColumn));
    sym.Set("lspKind", Napi::Number::New(env, AstTypeToLspSymbolKind(type)));
    sym.Set("astType", Napi::Number::New(env, static_cast<int>(type)));
    sym.Set("astTypeName", Napi::String::New(env, node->get_ast_type_as_string()));
    
    return sym;
}

void ParserWrapper::CollectSymbols(PNode node, std::vector<Napi::Object>& symbols, Napi::Env env) {
    if (!node) return;
    
    AST_type type = node->get_ast_type();
    
    if (IsSymbolNode(type)) {
        symbols.push_back(SymbolFromNode(env, node));
    }
    
    auto children = node->get_children();
    for (size_t i = 0; i < children.size(); i++) {
        CollectSymbols(children[i], symbols, env);
    }
}

void ParserWrapper::CollectFlatSymbolNames(PNode node, std::vector<std::string>& names) {
    if (!node) return;
    
    AST_type type = node->get_ast_type();
    
    if (IsSymbolNode(type)) {
        std::string name;
        if (node->has_token()) {
            name = node->get_token()->get_lexeme();
        }
        auto children = node->get_children();
        if (name.empty() && !children.empty()) {
            for (size_t i = 0; i < children.size(); i++) {
                PNode child = children[i];
                if (child && child->has_token()) {
                    PToken tok = child->get_token();
                    if (tok->get_token_type() == Token_type::VARNAME) {
                        name = tok->get_lexeme();
                        break;
                    }
                }
            }
        }
        if (!name.empty()) {
            names.push_back(name);
        }
    }
    
    auto children = node->get_children();
    for (size_t i = 0; i < children.size(); i++) {
        CollectFlatSymbolNames(children[i], names);
    }
}

Napi::Value ParserWrapper::GetAST(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (!parsed_ || !parser_) {
        return env.Null();
    }
    
    PNode root = parser_->get_root();
    if (!root) {
        return env.Null();
    }
    
    return NodeToJS(env, root);
}

Napi::Value ParserWrapper::GetErrors(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    Napi::Array result = Napi::Array::New(env, errors_.size());
    
    for (size_t i = 0; i < errors_.size(); i++) {
        result.Set(static_cast<uint32_t>(i), Napi::String::New(env, errors_[i]));
    }
    
    return result;
}

Napi::Value ParserWrapper::GetSymbols(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (!parsed_ || !parser_) {
        return Napi::Array::New(env, 0);
    }
    
    std::vector<Napi::Object> symbols;
    CollectSymbols(parser_->get_root(), symbols, env);
    
    Napi::Array result = Napi::Array::New(env, symbols.size());
    for (size_t i = 0; i < symbols.size(); i++) {
        result.Set(static_cast<uint32_t>(i), symbols[i]);
    }
    
    return result;
}

Napi::Value ParserWrapper::GetFlatSymbols(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (!parsed_ || !parser_) {
        return Napi::Array::New(env, 0);
    }
    
    std::vector<std::string> names;
    CollectFlatSymbolNames(parser_->get_root(), names);
    
    Napi::Array result = Napi::Array::New(env, names.size());
    for (size_t i = 0; i < names.size(); i++) {
        result.Set(static_cast<uint32_t>(i), Napi::String::New(env, names[i]));
    }
    
    return result;
}

Napi::Value ParserWrapper::AstTypeToString(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1 || !info[0].IsNumber()) {
        return Napi::String::New(env, "UNKNOWN");
    }
    
    int typeValue = info[0].As<Napi::Number>().Int32Value();
    
    // Use the AST_NODE_LIST X-macro
#define CASE_AST_TYPE(ENUM, NAME) \
    case static_cast<int>(AST_type::ENUM): return Napi::String::New(env, #NAME);
    
    switch (typeValue) {
        AST_NODE_LIST(CASE_AST_TYPE)
        default: return Napi::String::New(env, "UNKNOWN");
    }
    
#undef CASE_AST_TYPE
}

Napi::Value ParserWrapper::GetAstTypes(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    Napi::Object result = Napi::Object::New(env);
    
    // Use the AST_NODE_LIST X-macro
#define EXPORT_AST_TYPE(ENUM, NAME) \
    result.Set(#ENUM, Napi::Number::New(env, static_cast<int>(AST_type::ENUM)));
    
    AST_NODE_LIST(EXPORT_AST_TYPE)
    
#undef EXPORT_AST_TYPE
    
    return result;
}